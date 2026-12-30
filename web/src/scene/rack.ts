import * as THREE from "three";
import type { Item } from "../domain/types";
import { daysLeft, statusFor, formatDate } from "../domain/date";
import { t, type Lang } from "../i18n/i18n";

export interface RackCallbacks {
  onSelect: (id: string) => void;
  onConsume: (id: string, mode: "ate" | "threw") => void;
}

interface Opts {
  container: HTMLElement;
  getLang: () => Lang;
  getSoonDays: () => number;
  onSelect: (id: string) => void;
  onConsume: (id: string, mode: "ate" | "threw") => void;
}

const COLORS = {
  pista: 0xcfe0c8,
  steel: 0xaeb8bd,
  ink: 0x16242c,
  chilli: 0xb9301f,
  turmeric: 0xe5a000,
  curry: 0x2f6b3a,
  shelf: 0xd9d2c8,
  wall: 0xcfe0c8,
};

const STATUS_COLOR: Record<string, number> = {
  expired: COLORS.chilli,
  soon: COLORS.turmeric,
  safe: COLORS.curry,
};

type MeshItem = {
  id: string;
  group: THREE.Group;
  body: THREE.Mesh;
  label: THREE.Sprite;
  baseY: number;
  targetZ: number;
  targetY: number;
  targetRotY: number;
  status: string;
  days: number | null;
};

export function createRack(opts: Opts) {
  const { container } = opts;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.wall);
  scene.fog = new THREE.Fog(COLORS.wall, 8, 18);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, 3.2, 7.2);
  camera.lookAt(0, 1.0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(0xffffff, 0.75);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff6e6, 0.95);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdde8ff, 0.25);
  fill.position.set(-4, 3, 2);
  scene.add(fill);

  // Rack structure
  const rack = new THREE.Group();
  scene.add(rack);

  const steelMat = new THREE.MeshStandardMaterial({ color: COLORS.steel, roughness: 0.35, metalness: 0.7 });
  const shelfMat = new THREE.MeshStandardMaterial({ color: COLORS.shelf, roughness: 0.8, metalness: 0.05 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xdce8d8, roughness: 1 });

  const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 0.15), wallMat);
  back.position.set(0, 1.8, -2.2);
  back.receiveShadow = true;
  rack.add(back);

  // shelves (3 levels)
  const shelfYs = [0.35, 1.35, 2.35];
  for (const y of shelfYs) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 2.2), shelfMat);
    shelf.position.set(0, y, -1.1);
    shelf.receiveShadow = true;
    shelf.castShadow = true;
    rack.add(shelf);
    // front edge marker (today line)
    const edge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: COLORS.ink, roughness: 0.6, metalness: 0.1 }));
    edge.position.set(0, y + 0.08, 0.0);
    rack.add(edge);
  }

  // side rails
  for (const x of [-3.2, 3.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 2.4), steelMat);
    rail.position.set(x, 1.7, -1.1);
    rail.castShadow = true;
    rail.receiveShadow = true;
    rack.add(rail);
  }

  // expired tray below front edge
  const tray = new THREE.Group();
  tray.position.set(0, -0.45, 0.6);
  scene.add(tray);
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 1.2), steelMat);
  trayBase.receiveShadow = true;
  trayBase.castShadow = true;
  tray.add(trayBase);
  const trayFront = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 0.08), steelMat);
  trayFront.position.set(0, 0.18, 0.56);
  trayFront.castShadow = true;
  tray.add(trayFront);
  const trayBack = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 0.08), steelMat);
  trayBack.position.set(0, 0.18, -0.56);
  tray.add(trayBack);

  // drop targets (tiffin = ate, bin = threw) - visible as simple objects
  const tiffin = makeTiffin();
  tiffin.group.position.set(-3.8, -0.1, 1.3);
  scene.add(tiffin.group);
  const bin = makeBin();
  bin.group.position.set(3.8, -0.1, 1.3);
  scene.add(bin.group);

  let items: Item[] = [];
  let previewOffset = 0; // days into future from today
  let meshes: MeshItem[] = [];
  let selectedId: string | null = null;
  let hoveredId: string | null = null;
  let dragging: MeshItem | null = null;
  let dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
  let pointer = new THREE.Vector2();
  let raycaster = new THREE.Raycaster();
  let needsRender = true;
  let animating = false;
  let undoTimer: number | null = null;
  let lastAction: { id: string; mode: "ate" | "threw" } | null = null;

  function makeLabel(item: Item, status: string, days: number | null): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // background card
    ctx.fillStyle = "rgba(255,252,246,0.94)";
    roundRect(ctx, 8, 8, 240, 144, 16);
    ctx.fill();
    // status stripe
    ctx.fillStyle = status === "expired" ? "#B9301F" : status === "soon" ? "#E5A000" : "#2F6B3A";
    roundRect(ctx, 8, 8, 240, 26, 16);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px Anek Devanagari, Anek Kannada, sans-serif";
    ctx.fillText(t(opts.getLang(), `status.${status}`), 18, 26);
    // name
    ctx.fillStyle = "#16242C";
    ctx.font = "22px Anek Devanagari, Anek Kannada, sans-serif";
    wrapText(ctx, item.name || "", 18, 62, 220, 24);
    // date (dot stamp style)
    ctx.fillStyle = "#16242C";
    ctx.font = "20px Doto, monospace";
    ctx.fillText(formatDate(item.expiryDate, opts.getLang()), 18, 118);
    // days
    ctx.fillStyle = "#445";
    ctx.font = "14px Anek Devanagari, Anek Kannada, sans-serif";
    const dl = days === null ? "" : days < 0 ? `${Math.abs(days)}d ago` : days === 0 ? "today" : `${days}d`;
    ctx.fillText(dl, 18, 140);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.1, 0.7, 1);
    sprite.position.set(0, 0.7, 0.35);
    sprite.userData.isLabel = true;
    return sprite;
  }

  function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
    const words = text.split(/\s+/);
    let line = "";
    let yy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = words[i];
        yy += lineH;
        if (yy > y + lineH) break;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function makeBody(category: Item["category"], status: string): THREE.Mesh {
    let geo: THREE.BufferGeometry;
    switch (category) {
      case "bottle":
        geo = new THREE.CylinderGeometry(0.22, 0.26, 0.9, 20); break;
      case "jar":
        geo = new THREE.CylinderGeometry(0.3, 0.3, 0.7, 20); break;
      case "carton":
        geo = new THREE.BoxGeometry(0.7, 0.85, 0.45); break;
      case "medicine_strip":
        geo = new THREE.BoxGeometry(0.8, 0.18, 0.45); break;
      case "tube":
        geo = new THREE.CylinderGeometry(0.12, 0.2, 0.85, 16); break;
      case "pouch":
      default: {
        geo = new THREE.BoxGeometry(0.65, 0.85, 0.22);
        // soften pouch by scaling - simple
        break;
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      color: status === "expired" ? 0xd8b0a8 : status === "soon" ? 0xf0dea8 : 0xe8efe4,
      roughness: 0.7,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function makeTiffin() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xb7c2c8, roughness: 0.25, metalness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 24), mat);
    base.position.y = 0.18;
    base.castShadow = true; base.receiveShadow = true; g.add(base);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 24), mat);
    lid.position.y = 0.4; lid.castShadow = true; g.add(lid);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), mat);
    knob.position.y = 0.5; g.add(knob);
    return { group: g, type: "ate" as const };
  }
  function makeBin() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8f9aa1, roughness: 0.35, metalness: 0.6 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.75, 20, 1, true), mat);
    body.position.y = 0.38; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 10, 24), mat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.75; g.add(rim);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mat);
    bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; g.add(bottom);
    return { group: g, type: "threw" as const };
  }

  function computeLayout(list: Item[], offset: number) {
    // depth = time. front edge (z=0) is "today" (preview day). larger daysLeft => further back (negative z).
    // previewOffset shifts the "as of" day forward.
    const from = new Date();
    from.setDate(from.getDate() + offset);
    const fromISO = `${from.getFullYear()}-${String(from.getMonth()+1).padStart(2,"0")}-${String(from.getDate()).padStart(2,"0")}`;
    const soonDays = opts.getSoonDays();
    const visible = list.filter((it) => it.quantity > 0).slice(0, 30);
    const sorted = [...visible].sort((a,b)=> (a.expiryDate||"").localeCompare(b.expiryDate||""));
    return sorted.map((item, i) => {
      const days = daysLeft(item.expiryDate, fromISO);
      const st = statusFor(item.expiryDate, soonDays, fromISO);
      const shelfIndex = i % 3;
      const slot = Math.floor(i / 3);
      const x = -2.4 + (slot % 5) * 1.2;
      const shelfY = shelfYs[shelfIndex];
      let z: number;
      let y: number;
      if (days !== null && days < 0) {
        // expired: drop to tray
        z = 0.55 + (slot % 4) * 0.18;
        y = -0.25 + (slot % 2) * 0.08;
      } else {
        const d = Math.max(0, Math.min(30, days ?? 30));
        // 0 days => at front edge (z ~ -0.1), 30 days => back (z ~ -1.9)
        z = -0.1 - (d / 30) * 1.8;
        y = shelfY + 0.52;
      }
      return { item, days, status: st, x, y, z, shelfY };
    });
  }

  function rebuild() {
    // clear old meshes
    for (const m of meshes) {
      scene.remove(m.group);
      m.group.traverse((obj: any) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((mm: any)=>{mm.map?.dispose(); mm.dispose();});
          else { obj.material.map?.dispose?.(); obj.material.dispose(); }
        }
      });
    }
    meshes = [];
    const layout = computeLayout(items, previewOffset);
    for (const l of layout) {
      const group = new THREE.Group();
      const body = makeBody(l.item.category, l.status);
      body.position.y = 0;
      group.add(body);
      const label = makeLabel(l.item, l.status, l.days);
      group.add(label);
      group.position.set(l.x, l.y, l.z);
      group.userData.id = l.item.id;
      group.userData.baseY = l.y;
      scene.add(group);
      meshes.push({ id: l.item.id, group, body, label, baseY: l.y, targetZ: l.z, targetY: l.y, targetRotY: 0, status: l.status, days: l.days });
    }
    needsRender = true;
  }

  function updatePositions() {
    const layout = computeLayout(items, previewOffset);
    const byId = new Map(layout.map(l => [l.item.id, l]));
    // remove missing, add new
    const existing = new Set(meshes.map(m=>m.id));
    let changed = false;
    for (const l of layout) {
      if (!existing.has(l.item.id)) { rebuild(); return; }
    }
    if (layout.length !== meshes.length) { rebuild(); return; }
    for (const m of meshes) {
      const l = byId.get(m.id);
      if (!l) continue;
      m.targetZ = l.z;
      m.targetY = (selectedId === m.id && !dragging) ? l.y + 0.35 : l.y;
      m.targetRotY = (selectedId === m.id && !dragging) ? Math.PI * 0.35 : 0;
      // update color/label if status changed
      if (m.status !== l.status || m.days !== l.days) {
        m.status = l.status; m.days = l.days;
        (m.body.material as THREE.MeshStandardMaterial).color.setHex(
          l.status === "expired" ? 0xd8b0a8 : l.status === "soon" ? 0xf0dea8 : 0xe8efe4
        );
        m.group.remove(m.label);
        m.label.material.map?.dispose();
        m.label.material.dispose();
        m.label = makeLabel(l.item, l.status, l.days);
        m.group.add(m.label);
      }
      changed = true;
    }
    if (changed) needsRender = true;
  }

  function resize() {
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 360;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    needsRender = true;
  }

  function render() { renderer.render(scene, camera); needsRender = false; }

  function tick() {
    let moving = false;
    for (const m of meshes) {
      if (dragging && dragging.id === m.id) continue;
      const p = m.group.position;
      const dz = m.targetZ - p.z;
      const dy = m.targetY - p.y;
      const dr = m.targetRotY - m.group.rotation.y;
      if (Math.abs(dz) > 0.01 || Math.abs(dy) > 0.01 || Math.abs(dr) > 0.01) {
        p.z += dz * 0.18;
        p.y += dy * 0.18;
        m.group.rotation.y += dr * 0.18;
        moving = true;
      } else {
        p.z = m.targetZ; p.y = m.targetY; m.group.rotation.y = m.targetRotY;
      }
    }
    if (moving || needsRender) render();
    requestAnimationFrame(tick);
  }

  function setPointer(e: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pick(e: PointerEvent): MeshItem | null {
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    const objs = meshes.map(m => m.body);
    const hits = raycaster.intersectObjects(objs, false);
    if (!hits.length) return null;
    const obj = hits[0].object;
    return meshes.find(m => m.body === obj) || null;
  }

  function onPointerDown(e: PointerEvent) {
    const m = pick(e);
    if (!m) { if (selectedId) { selectedId = null; updatePositions(); } return; }
    dragging = m;
    selectedId = m.id;
    (renderer.domElement as any).setPointerCapture?.(e.pointerId);
    updatePositions();
  }
  function onPointerMove(e: PointerEvent) {
    if (!dragging) return;
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    const pt = new THREE.Vector3();
    raycaster.ray.intersectPlane(dragPlane, pt);
    if (pt) {
      dragging.group.position.x = Math.max(-4.5, Math.min(4.5, pt.x));
      dragging.group.position.y = Math.max(-0.5, Math.min(3.2, pt.y));
      dragging.group.position.z = Math.max(-2.2, Math.min(1.8, pt.z));
      needsRender = true;
    }
  }
  function onPointerUp(e: PointerEvent) {
    if (!dragging) return;
    const m = dragging;
    dragging = null;
    // check drop targets
    const pos = m.group.position;
    const tiffinPos = tiffin.group.position;
    const binPos = bin.group.position;
    const dT = pos.distanceTo(tiffinPos);
    const dB = pos.distanceTo(binPos);
    if (dT < 1.1) {
      opts.onConsume(m.id, "ate");
      selectedId = null;
      return;
    }
    if (dB < 1.1) {
      opts.onConsume(m.id, "threw");
      selectedId = null;
      return;
    }
    // if it was just a tap (didn't move much), select
    opts.onSelect(m.id);
    updatePositions();
  }

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointerleave", () => { if (dragging) { dragging = null; updatePositions(); } });
  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(tick);

  return {
    setItems(next: Item[]) { items = next; rebuild(); },
    setPreviewOffset(days: number) { previewOffset = Math.max(0, Math.min(30, Math.round(days))); updatePositions(); },
    getSelected() { return selectedId; },
    select(id: string | null) { selectedId = id; updatePositions(); },
    destroy() {
      window.removeEventListener("resize", resize);
      renderer.domElement.remove();
      renderer.dispose();
    }
  };
}
