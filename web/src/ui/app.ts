import type { Item, Category } from "../domain/types";
import jsQR from "jsqr";
import { Html5Qrcode } from "html5-qrcode";
import Tesseract from "tesseract.js";
import { daysLeft, statusFor, formatDate, expiryFromMfg, todayISO } from "../domain/date";
import { t, type Lang } from "../i18n/i18n";
import { getState, subscribe, dispatch, newItem, visibleItems } from "../store/store";
import { scanPhoto } from "../api/client";

type Filter = "all" | "expired" | "soon" | "safe";
type View = "items" | "scan" | "history" | "settings";

export function mountApp(root: HTMLElement) {
  let filter: Filter = "all";
  let view: View = "items";
  let editing: Item | null = null;
  let showAdd = false;
  let lastUndoId: string | null = null;
  let toastTimer: number | null = null;
  let cameraStream: MediaStream | null = null;
  let scanTimer: number | null = null;

  function lang(): Lang { return getState().lang; }
  function tr(key: string, vars?: Record<string, string | number>) { return t(lang(), key, vars); }
  function esc(s: unknown) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function statusOf(item: Item) { return statusFor(item.expiryDate, getState().settings.soonDays, todayISO()); }
  function closeSheet() { showAdd = false; editing = null; const el = root.querySelector<HTMLElement>("#sheet"); if (el) { el.classList.remove("show"); el.innerHTML = ""; } }
  function openAdd(prefill?: Partial<Item>) { editing = null; showAdd = true; renderSheet(prefill); }
  function openEdit(item: Item) { editing = item; showAdd = true; renderSheet(item); }

  function stopCamera() {
    if (scanTimer) { window.clearInterval(scanTimer); scanTimer = null; }
    if (cameraStream) { cameraStream.getTracks().forEach(t => t.stop()); cameraStream = null; }
  }

  function showToast(label: string, undoId?: string) {
    lastUndoId = undoId || null;
    const el = root.querySelector<HTMLElement>("#toast");
    if (!el) return;
    el.innerHTML = `<span>${esc(label)}</span>${undoId ? `<button id="undo-btn" type="button">${esc(tr("action.undo"))}</button>` : ""}`;
    el.classList.add("show");
    el.querySelector("#undo-btn")?.addEventListener("click", () => { if (lastUndoId) dispatch({ type: "undo", id: lastUndoId }); lastUndoId = null; el.classList.remove("show"); });
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { el.classList.remove("show"); lastUndoId = null; }, 5000);
  }

  function consume(id: string, mode: "ate" | "threw") {
    const item = getState().items.find((i) => i.id === id);
    if (!item || item.quantity <= 0) return;
    dispatch({ type: "consume", id, mode, qty: 1 });
    showToast(mode === "ate" ? tr("action.ate") : tr("action.threw"), id);
  }

  function filteredItems() {
    const items = visibleItems(getState()).slice().sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    if (filter === "all") return items;
    return items.filter((i) => statusOf(i) === filter);
  }
  function counts() {
    const items = visibleItems(getState());
    let expired = 0, soon = 0, safe = 0;
    for (const it of items) { const st = statusOf(it); if (st === "expired") expired++; else if (st === "soon") soon++; else safe++; }
    return { expired, soon, safe, total: items.length };
  }
  function daysText(item: Item) {
    const dl = daysLeft(item.expiryDate, todayISO());
    if (dl === null) return "";
    if (dl < 0) return tr("days.expiredAgo", { n: Math.abs(dl) });
    if (dl === 0) return tr("days.today");
    if (dl === 1) return tr("days.tomorrow");
    return tr("days.left", { n: dl });
  }

  function render() {
    const s = getState();
    const c = counts();
    const items = filteredItems();
    root.innerHTML = `
      <div class="page">
        <header class="top">
          <div class="brand">
            <div>
              <h1>Expiry<span>Eye</span></h1>
              <p>${esc(lang()==="en"?"Track expiry dates before they surprise you.":lang()==="kn"?"ಅವಧಿ ಮುಗಿಯುವ ಮೊದಲು ಬಳಸಿ.":"एक्सपायरी से पहले इस्तेमाल करें।")}</p>
            </div>
          </div>
          <div class="top-actions">
            <div class="lang" aria-label="${esc(tr("lang.label"))}">
              ${(["en","kn","hi"] as Lang[]).map(l => `<button type="button" data-lang="${l}" class="${s.lang===l?"active":""}">${l==="en"?"English":l==="kn"?"ಕನ್ನಡ":"हिन्दी"}</button>`).join("")}
            </div>
            <button class="btn primary" id="add-top" type="button">${esc(tr("action.add"))}</button>
          </div>
        </header>

        <nav class="main-nav">
          ${([["items",tr("nav.items")],["scan",tr("nav.scan")],["history",tr("nav.history")],["settings",tr("nav.settings")]] as [View,string][]).map(([k,label]) =>
            `<button class="nav-btn ${view===k?"active":""}" data-view="${k}" type="button">${label}</button>`).join("")}
        </nav>

        ${view === "items" ? `
        <section class="hero">
          <div class="hero-card">
            <div class="eyebrow">${esc(tr("hero.eyebrow"))}</div>
            <h2>${esc(tr("hero.title1"))}<em>${esc(tr("hero.title2"))}</em></h2>
            <p class="sub">${esc(tr("hero.sub"))}</p>
            <div class="hero-actions">
              <button class="btn primary" id="add-hero" type="button">${esc(tr("action.add"))}</button>
              <button class="btn soft" id="go-scan" type="button">${esc(tr("hero.scan"))}</button>
            </div>
          </div>
          <div class="summary">
            <h3>${esc(tr("overview"))}</h3>
            <div class="stats">
              <div class="stat expired"><div class="num">${c.expired}</div><div class="label">${esc(tr("status.expired"))}</div></div>
              <div class="stat soon"><div class="num">${c.soon}</div><div class="label">${esc(tr("status.soon"))}</div></div>
              <div class="stat safe"><div class="num">${c.safe}</div><div class="label">${esc(tr("status.safe"))}</div></div>
            </div>
            <p class="muted" style="margin-top:14px;">${esc(tr("overview.note",{n:c.total}))}</p>
          </div>
        </section>

        <div class="section-head">
          <div><h3>${esc(tr("items.title"))}</h3><p>${esc(tr("items.sub"))}</p></div>
          <div class="filters">
            ${(["all","expired","soon","safe"] as Filter[]).map(f => `<button class="filter ${filter===f?"active":""}" data-filter="${f}" type="button">${f==="all"?esc(tr("filter.all")):esc(tr(`status.${f}`))}</button>`).join("")}
          </div>
        </div>

        ${items.length === 0 ? `<div class="empty"><strong>${esc(tr("rack.empty"))}</strong>${esc(tr("empty.add"))}</div>` : `
          <div class="grid">
            ${items.map(item => {
              const st = statusOf(item);
              return `
              <article class="card">
                <div class="card-top">
                  <div>
                    <div class="cat">${esc(tr("cat."+item.category) || item.category)}</div>
                    <div class="name">${esc(item.name)}</div>
                  </div>
                  <span class="badge ${st}">${esc(tr(`status.${st}`))}</span>
                </div>
                <div class="date">${esc(formatDate(item.expiryDate, lang()))}</div>
                <div class="meta">${esc(daysText(item))}${item.batch ? ` · ${esc(tr("field.batch"))}: ${esc(item.batch)}` : ""} · ${esc(tr("field.qty"))}: ${item.quantity}</div>
                <div class="card-actions">
                  <button class="btn" data-edit="${esc(item.id)}" type="button">${esc(tr("action.edit"))}</button>
                  <button class="btn" data-ate="${esc(item.id)}" type="button">${esc(tr("action.ate"))}</button>
                  <button class="btn" data-threw="${esc(item.id)}" type="button">${esc(tr("action.threw"))}</button>
                </div>
              </article>`;
            }).join("")}
          </div>`}
        ` : ""}

        ${view === "scan" ? renderScanView() : ""}
        ${view === "history" ? renderHistoryView() : ""}
        ${view === "settings" ? renderSettingsView() : ""}
      </div>

      <div class="sheet-backdrop" id="sheet"></div>
      <div class="toast" id="toast"></div>
    `;

    wireCommon();
    if (view === "items") wireItems();
    if (view === "scan") wireScan();
    if (view === "settings") wireSettings();
  }

  function renderScanView() {
    return `
      <section class="panel-card">
        <div class="section-head" style="margin-top:0">
          <div><h3>${esc(tr("scan.heading"))}</h3><p>${esc(tr("scan.sub"))}</p></div>
        </div>
        <div class="scan-grid">
          <div class="scan-box">
            <h4>${esc(tr("scan.camera"))}</h4>
            <p class="muted">${esc(tr("scan.cameraSub"))}</p>
            <video id="scan-video" autoplay playsinline muted style="width:100%;min-height:220px;background:#111;border-radius:14px;display:none;"></video>
            <p id="scan-live-msg" class="muted" style="margin-top:10px;"></p>
            <div class="actions">
              <button class="btn primary" id="start-camera" type="button">${esc(tr("scan.start"))}</button>
              <button class="btn" id="capture-frame" type="button">${esc(tr("scan.now"))}</button>
              <button class="btn" id="stop-camera" type="button">${esc(tr("scan.stop"))}</button>
            </div>
            <div class="field" style="margin-top:14px;">
              <label>${esc(tr("scan.uploadBarcode"))}</label>
              <input id="barcode-image" type="file" accept="image/*" />
            </div>
          </div>
          <div class="scan-box">
            <h4>${esc(tr("scan.photoLabel"))}</h4>
            <p class="muted">${esc(tr("scan.photoSub"))}</p>
            <video id="label-video" autoplay playsinline muted style="width:100%;min-height:220px;background:#111;border-radius:14px;display:none;margin-bottom:10px;"></video>
            <div class="actions" style="margin-bottom:10px;">
              <button class="btn primary" id="start-label-camera" type="button">${lang()==="en"?"Start label camera":lang()==="kn"?"????? ???????? ??????????":"???? ????? ???? ????"}</button>
              <button class="btn" id="capture-label" type="button">${lang()==="en"?"Capture & read date":lang()==="kn"?"?????????? ?????? ???":"?????? ???? ?? ????? ?????"}</button>
              <button class="btn" id="stop-label-camera" type="button">${esc(tr("scan.stop"))}</button>
            </div>
            <div class="field">
              <label>${lang()==="en"?"Or upload label photo":lang()==="kn"?"???? ????? ???? ???????? ????":"?? ???? ???? ????? ????"}</label>
              <input id="expiry-photo" type="file" accept="image/*" />
            </div>
            <p id="photo-scan-msg" class="muted" style="margin-top:10px;"></p>
          </div>
        </div>
        <div id="scan-result" style="margin-top:16px;"></div>
      </section>`;
  }

  function renderHistoryView() {
    const items = getState().items.slice();
    const entries: {name:string; action:string; at:string; qty?:number}[] = [];
    for (const it of items) {
      for (const h of (it.history||[])) entries.push({ name: it.name, action: h.action, at: h.at, qty: h.qty });
    }
    entries.sort((a,b)=> (b.at||"").localeCompare(a.at||""));
    return `
      <section class="panel-card">
        <div class="section-head" style="margin-top:0"><div><h3>${esc(tr("history.title"))}</h3><p>${esc(tr("history.sub"))}</p></div></div>
        ${entries.length===0 ? `<div class="empty"><strong>${esc(tr("history.empty"))}</strong>${esc(tr("history.emptySub"))}</div>` :
          `<div class="history-list">${entries.slice(0,100).map(e=>`
            <div class="history-row">
              <div><strong>${esc(e.name)}</strong><div class="muted">${esc(e.action)}${e.qty?` · qty ${e.qty}`:""}</div></div>
              <div class="muted">${esc(new Date(e.at).toLocaleString())}</div>
            </div>`).join("")}</div>`}
      </section>`;
  }

  function reminderSettings() {
    try { return JSON.parse(localStorage.getItem("expiryeye_reminders") || "{}"); } catch { return {}; }
  }
  function saveReminderSettings(v: any) { localStorage.setItem("expiryeye_reminders", JSON.stringify(v)); }

  function renderSettingsView() {
    const s = getState();
    const r = reminderSettings();
    return `
      <section class="panel-card">
        <div class="section-head" style="margin-top:0"><div><h3>${esc(tr("settings.title"))}</h3><p>${esc(tr("settings.sub"))}</p></div></div>
        <div class="field" style="max-width:320px;">
          <label>${esc(tr("settings.soonDays"))}</label>
          <input id="soon-days" type="number" min="1" max="30" value="${s.settings.soonDays}" />
        </div>
        <div class="field" style="max-width:320px;">
          <label>${esc(tr("lang.label"))}</label>
          <select id="lang-select">
            <option value="en" ${s.lang==="en"?"selected":""}>English</option>
            <option value="kn" ${s.lang==="kn"?"selected":""}>ಕನ್ನಡ</option>
            <option value="hi" ${s.lang==="hi"?"selected":""}>हिन्दी</option>
          </select>
        </div>
        <hr style="border:none;border-top:1px solid #e6e3dc;margin:18px 0;" />
        <h4 style="margin:0 0 8px;font-size:20px;">${esc(tr("settings.reminders"))}</h4>
        <p class="muted" id="notif-status">${esc(lang()==="en"?"Notification permission: ":lang()==="kn"?"ಸೂಚನೆ ಅನುಮತಿ: ":"नोटिफिकेशन अनुमति: ")}${typeof Notification !== "undefined" ? Notification.permission : (lang()==="en"?"not supported":lang()==="kn"?"ಬೆಂಬಲಿತವಲ್ಲ":"समर्थित नहीं")}</p>
        <div class="field" style="max-width:320px;">
          <label>${esc(tr("settings.remindTime"))}</label>
          <input id="remind-time" type="time" value="${esc(r.time || "09:00")}" />
        </div>
        <div class="actions">
          <button class="btn" id="enable-notifs" type="button">${esc(tr("settings.enableNotifs"))}</button>
          <button class="btn" id="check-reminders" type="button">${esc(tr("settings.checkNow"))}</button>
          <button class="btn" id="install-app" type="button">${esc(tr("settings.install"))}</button>
          <button class="btn" id="share-app" type="button">${esc(tr("settings.share"))}</button>
        </div>
        <div class="field" style="max-width:520px;margin-top:14px;">
          <label>${lang()==="en"?"Backend API URL (for photo scan on hosted site)":lang()==="kn"?"????????? API URL (?????? ????? ?????????? ???? ???????????)":"Backend API URL (??????? ???? ?? ???? ????? ?? ???)"}</label>
          <input id="api-base" type="url" value="${esc(typeof localStorage!=="undefined"?(localStorage.getItem("expiryeye_api_base")||""):"")}" placeholder="https://your-backend.onrender.com" />
          <p class="muted">${lang()==="en"?"Leave empty for default. Set this to your Render backend URL to enable label photo scan on GitHub Pages.":lang()==="kn"?"??????????? ???? ????. GitHub Pages ????? ????? ???? ???????? ?????? ????? Render backend URL ???????.":"???????? ?? ??? ???? ??????? GitHub Pages ?? ???? ???? ????? ???? ???? ?? ??? Render backend URL ??????"}</p>
        </div>
        <p class="muted" style="margin-top:12px;">${esc(tr("settings.note"))}</p>
      </section>`;
  }

  function wireCommon() {
    root.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach(btn => btn.addEventListener("click", () => dispatch({ type:"setLang", lang: btn.dataset.lang as Lang })));
    root.querySelectorAll<HTMLButtonElement>("[data-view]").forEach(btn => btn.addEventListener("click", () => { stopCamera(); view = (btn.dataset.view as View) || "items"; render(); }));
    root.querySelector("#add-top")?.addEventListener("click", () => openAdd());
  }

  function wireItems() {
    root.querySelector("#add-hero")?.addEventListener("click", () => openAdd());
    root.querySelector("#go-scan")?.addEventListener("click", () => { view = "scan"; render(); });
    root.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach(btn => btn.addEventListener("click", () => { filter = (btn.dataset.filter as Filter) || "all"; render(); }));
    root.querySelectorAll<HTMLButtonElement>("[data-edit]").forEach(btn => btn.addEventListener("click", () => { const item = getState().items.find(i=>i.id===btn.dataset.edit); if(item) openEdit(item); }));
    root.querySelectorAll<HTMLButtonElement>("[data-ate]").forEach(btn => btn.addEventListener("click", () => consume(btn.dataset.ate!, "ate")));
    root.querySelectorAll<HTMLButtonElement>("[data-threw]").forEach(btn => btn.addEventListener("click", () => consume(btn.dataset.threw!, "threw")));
  }

  function checkReminders(showAlert = true) {
    const s = getState();
    const items = visibleItems(s);
    const expiring = items.filter(it => {
      const st = statusFor(it.expiryDate, s.settings.soonDays, todayISO());
      return st === "expired" || st === "soon";
    }).sort((a,b)=>a.expiryDate.localeCompare(b.expiryDate));
    if (expiring.length === 0) {
      if (showAlert) showToast(tr("msg.noExpiring"));
      return;
    }
    const names = expiring.slice(0,3).map(i=>i.name).join(", ");
    const msg = `${expiring.length} item(s) need attention: ${names}${expiring.length>3?"...":""}`;
    if (showAlert) showToast(msg);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification("ExpiryEye reminder", { body: msg, icon: "/icon.svg" }); } catch {}
    }
    localStorage.setItem("expiryeye_last_reminder", todayISO());
  }

  function wireSettings() {
    root.querySelector<HTMLInputElement>("#soon-days")?.addEventListener("change", (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      if (Number.isFinite(v) && v >= 1) dispatch({ type:"setSoonDays", days: v });
    });
    root.querySelector<HTMLSelectElement>("#lang-select")?.addEventListener("change", (e) => {
      dispatch({ type:"setLang", lang: (e.target as HTMLSelectElement).value as Lang });
    });
    root.querySelector<HTMLInputElement>("#remind-time")?.addEventListener("change", (e) => {
      const r = reminderSettings(); r.time = (e.target as HTMLInputElement).value || "09:00"; saveReminderSettings(r);
      showToast(tr("msg.savedTime"));
    });
    root.querySelector("#enable-notifs")?.addEventListener("click", async () => {
      if (typeof Notification === "undefined") { showToast(lang()==="en"?"Notifications not supported in this browser.":lang()==="kn"?"ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸೂಚನೆಗಳು ಬೆಂಬಲಿತವಲ್ಲ.":"इस ब्राउज़र में नोटिफिकेशन समर्थित नहीं हैं।"); return; }
      const perm = await Notification.requestPermission();
      const el = root.querySelector<HTMLElement>("#notif-status");
      if (el) el.textContent = (lang()==="en"?"Notification permission: ":lang()==="kn"?"ಸೂಚನೆ ಅನುಮತಿ: ":"नोटिफिकेशन अनुमति: ") + perm;
      if (perm === "granted") showToast(tr("msg.notifOn"));
      else showToast(tr("msg.notifOff"));
    });
    root.querySelector("#check-reminders")?.addEventListener("click", () => checkReminders(true));
    root.querySelector("#install-app")?.addEventListener("click", async () => {
      const p = (window as any).__pwaPrompt;
      if (p) { p.prompt(); await p.userChoice.catch(()=>{}); (window as any).__pwaPrompt = null; showToast(lang()==="en"?"Install prompt opened.":lang()==="kn"?"ಸ್ಥಾಪನೆ ಪ್ರಾಂಪ್ಟ್ ತೆರೆಯಲಾಗಿದೆ.":"इंस्टॉल प्रॉम्प्ट खुल गया।"); }
      else showToast(lang()==="en"?"Install from browser menu (Add to Home Screen / Install app).":lang()==="kn"?"ಬ್ರೌಸರ್ ಮೆನುವಿನಿಂದ ಸ್ಥಾಪಿಸಿ (Add to Home Screen / Install app).":"ब्राउज़र मेनू से इंस्टॉल करें (Add to Home Screen / Install app)।");
    });
    root.querySelector<HTMLInputElement>("#api-base")?.addEventListener("change", (e) => {
      const v = ((e.target as HTMLInputElement).value || "").trim().replace(/\/+$/, "");
      localStorage.setItem("expiryeye_api_base", v);
      showToast(lang()==="en"?"Backend URL saved. Reload to apply.":lang()==="kn"?"Backend URL ??????????. ????????? ?????? ????.":"Backend URL ??? ???? ???? ???? ?? ??? ????? ?????");
    });
    root.querySelector("#share-app")?.addEventListener("click", async () => {
      const url = window.location.href;
      try {
        if ((navigator as any).share) {
          await (navigator as any).share({ title: "ExpiryEye", text: "Track expiry dates with ExpiryEye", url });
          return;
        }
      } catch {}
      try { await navigator.clipboard.writeText(url); showToast(lang()==="en"?"Link copied. Send it to your friends.":lang()==="kn"?"ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ. ಸ್ನೇಹಿತರಿಗೆ ಕಳುಹಿಸಿ.":"लिंक कॉपी हो गया। दोस्तों को भेजें।"); }
      catch { prompt(lang()==="en"?"Copy this link:":lang()==="kn"?"ಈ ಲಿಂಕ್ ನಕಲಿಸಿ:":"यह लिंक कॉपी करें:", url); }
    });
  }

  async function detectBarcodeFromVideo(video: HTMLVideoElement): Promise<{raw:string, format:string} | null> {
    const BD = (window as any).BarcodeDetector;
    if (BD) {
      try {
        const detector = new BD({ formats: ["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"] });
        const codes = await detector.detect(video);
        if (codes && codes[0]?.rawValue) return { raw: codes[0].rawValue, format: codes[0].format || "barcode" };
      } catch {}
    }
    // Fallback: jsQR for QR codes from video frame
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx && canvas.width > 0) {
        ctx.drawImage(video, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) return { raw: code.data, format: "qr_code" };
      }
    } catch {}
    return null;
  }

  async function decodeBarcodeFromImage(file: File): Promise<{raw:string, format:string} | null> {
    const BD = (window as any).BarcodeDetector;
    if (BD) {
      try {
        const bmp = await createImageBitmap(file);
        const detector = new BD({ formats: ["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"] });
        const codes = await detector.detect(bmp);
        if (codes && codes[0]?.rawValue) return { raw: codes[0].rawValue, format: codes[0].format || "barcode" };
      } catch {}
    }
    // Fallback: jsQR for QR codes
    try {
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width; canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code && code.data) return { raw: code.data, format: "qr_code" };
      }
    } catch {}
    // Fallback: html5-qrcode scanFile (supports many formats)
    try {
      const tempId = "qr-file-temp";
      let el = document.getElementById(tempId);
      if (!el) { el = document.createElement("div"); el.id = tempId; el.style.display = "none"; document.body.appendChild(el); }
      const scanner = new Html5Qrcode(tempId);
      const text = await scanner.scanFile(file, false);
      try { await scanner.clear(); } catch {}
      if (text) return { raw: text, format: "barcode" };
    } catch {}
    return null;
  }

  function parseGs1(raw: string) {
    // Basic GS1 parser for common AIs: (01) GTIN, (17) expiry YYMMDD, (10) batch, (15) best before.
    const out: {gtin?:string; expiry?:string; batch?:string} = {};
    const s = raw.replace(/[\x1d]/g, "|");
    function parseDate(yymmdd: string) {
      if (!/^\d{6}$/.test(yymmdd)) return "";
      const yy = Number(yymmdd.slice(0,2)); const mm = Number(yymmdd.slice(2,4)); const dd = Number(yymmdd.slice(4,6));
      const year = 2000 + yy;
      const day = dd === 0 ? new Date(year, mm, 0).getDate() : dd;
      const d = new Date(year, mm-1, day);
      if (d.getFullYear()!==year || d.getMonth()!==mm-1 || d.getDate()!==day) return "";
      return `${year}-${String(mm).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    }
    // Only parse when explicit GS1 AI markers are present.
    const hasAi = /\((01|10|15|17)\)/.test(s) || s.includes("|");
    if (!hasAi) return out;
    const m17 = s.match(/(?:\||\(17\)|^17)(\d{6})/);
    const m15 = s.match(/(?:\||\(15\)|^15)(\d{6})/);
    const m10 = s.match(/(?:\||\(10\))([^\|]{1,20})/);
    const m01 = s.match(/(?:\||\(01\)|^01)(\d{14})/);
    if (m17) out.expiry = parseDate(m17[1]);
    if (!out.expiry && m15) out.expiry = parseDate(m15[1]);
    if (m10) out.batch = m10[1].trim();
    if (m01) out.gtin = m01[1];
    return out;
  }

  function showScanResult(raw: string, format: string) {
    const box = root.querySelector<HTMLElement>("#scan-result");
    if (!box) return;
    const gs1 = parseGs1(raw);
    const hasExpiry = !!gs1.expiry;
    box.innerHTML = `
      <div class="card">
        <div class="cat">${esc(format || "barcode")}</div>
        <div class="name">${esc(tr("scan.codeDetected"))}</div>
        <div class="meta" style="margin-top:8px;word-break:break-word;">${esc(raw)}</div>
        ${gs1.expiry ? `<div class="meta" style="margin-top:8px;">Expiry: <strong>${esc(gs1.expiry)}</strong></div>` : ""}
        ${gs1.batch ? `<div class="meta">Batch: ${esc(gs1.batch)}</div>` : ""}
        <p class="muted" style="margin-top:10px;">${hasExpiry ? (lang()==="en"?"Expiry found in barcode. Check before saving.":lang()==="kn"?"ಬಾರ್‌ಕೋಡ್‌ನಲ್ಲಿ ಅವಧಿ ಸಿಕ್ಕಿದೆ. ಉಳಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.":"बारकोड में एक्सपायरी मिली। सेव से पहले जांचें।") : (lang()==="en"?"This barcode identifies the product only. Product name/expiry are not inside normal barcodes. Add expiry manually or upload an expiry-label photo.":lang()==="kn"?"ಈ ಬಾರ್‌ಕೋಡ್ ಉತ್ಪನ್ನವನ್ನು ಮಾತ್ರ ಗುರುತಿಸುತ್ತದೆ. ಸಾಮಾನ್ಯ ಬಾರ್‌ಕೋಡ್‌ನಲ್ಲಿ ಹೆಸರು/ಅವಧಿ ಇರುವುದಿಲ್ಲ. ಅವಧಿಯನ್ನು ಕೈಯಿಂದ ಸೇರಿಸಿ ಅಥವಾ ಲೇಬಲ್ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.":"यह बारकोड सिर्फ उत्पाद पहचानता है। सामान्य बारकोड में नाम/एक्सपायरी नहीं होती। एक्सपायरी हाथ से जोड़ें या लेबल फोटो अपलोड करें।")}</p>
        <div class="actions">
          <button class="btn primary" id="use-code" type="button">${esc(tr("action.add"))}</button>
        </div>
      </div>`;
    box.querySelector("#use-code")?.addEventListener("click", () => openAdd({ name: "", batch: gs1.batch || "", expiryDate: gs1.expiry || "" }));
  }

  let html5Qr: Html5Qrcode | null = null;
  let labelStream: MediaStream | null = null;
  let labelScanTimer: number | null = null;
  let labelScanning = false;
  function stopLabelCamera() {
    if (labelScanTimer) { window.clearInterval(labelScanTimer); labelScanTimer = null; }
    labelScanning = false;
    if (labelStream) { labelStream.getTracks().forEach(t => t.stop()); labelStream = null; }
    const v = root.querySelector<HTMLVideoElement>("#label-video");
    if (v) { v.srcObject = null; v.style.display = "none"; }
  }

  function parseDateFromText(text: string): { expiry?: string; mfg?: string } {
    const rawText = (text || "").replace(/[|]/g, " ").replace(/\s+/g, " ").trim();
    const t = rawText;
    const out: { expiry?: string; mfg?: string } = {};
    const monthMap: Record<string,string> = {jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12",january:"01",february:"02",march:"03",april:"04",june:"06",july:"07",august:"08",september:"09",october:"10",november:"11",december:"12"};
    function norm(y:string,m:string,d:string) {
      let yy = Number(y); if (y.length===2) yy += (yy > 50 ? 1900 : 2000);
      const mm = Number(m); const dd = Number(d);
      if (yy<1990||yy>2100||mm<1||mm>12||dd<1||dd>31) return "";
      const dt = new Date(yy,mm-1,dd);
      if (dt.getFullYear()!==yy||dt.getMonth()!==mm-1||dt.getDate()!==dd) return "";
      return `${yy}-${String(mm).padStart(2,"0")}-${String(dd).padStart(2,"0")}`;
    }
    function parseAnyDate(raw: string): string {
      const s = raw.trim().replace(/\s+/g, " ");
      let m = s.match(/^(\d{4})[\/\-. ](\d{1,2})[\/\-. ](\d{1,2})$/);
      if (m) return norm(m[1], m[2], m[3]);
      m = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2,4})$/);
      if (m) return norm(m[3], m[2], m[1]); // DD/MM/YYYY (common on Indian products)
      m = s.match(/^(\d{1,2})[\/\-. ](\d{4})$/);
      if (m) return norm(m[2], m[1], "01"); // MM/YYYY
      m = s.match(/^(\d{1,2})\s*([A-Za-z]{3,9})\s*[\/\-. ]?\s*(\d{2,4})$/);
      if (m) { const mon = monthMap[m[2].toLowerCase()]; if (mon) return norm(m[3], mon, m[1]); }
      m = s.match(/^([A-Za-z]{3,9})\s*[\/\-. ]?\s*(\d{2,4})$/);
      if (m) { const mon = monthMap[m[1].toLowerCase()]; if (mon) return norm(m[2], mon, "01"); }
      m = s.match(/^(\d{2})(\d{2})(\d{2,4})$/); // DDMMYYYY or DDMMYY
      if (m) return norm(m[3], m[2], m[1]);
      return "";
    }
    const candidates: {type:"expiry"|"mfg"|"any"; date:string; idx:number}[] = [];
    function push(type:"expiry"|"mfg"|"any", date:string, idx:number){ if(date) candidates.push({type,date,idx}); }

    const patterns: {type:"expiry"|"mfg"; re: RegExp}[] = [
      {type:"expiry", re: /\b(?:exp(?:iry)?(?:\s*date)?|use\s*by|use\s*before|best\s*before|bb|bbe)\b\s*[:\-\.]?\s*([0-9]{1,2}[\/\-. ][0-9]{1,2}[\/\-. ][0-9]{2,4}|[0-9]{4}[\/\-. ][0-9]{1,2}[\/\-. ][0-9]{1,2}|[0-9]{1,2}[\/\-. ][0-9]{4}|[0-9]{1,2}\s*[A-Za-z]{3,9}\s*[0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4})/ig},
      {type:"mfg", re: /\b(?:mfg|mfd|mfg\.?\s*date|mfd\.?\s*date|manufactured|mfg\s*dt|packed\s*on|pkd|dom|date\s*of\s*mfg)\b\s*[:\-\.]?\s*([0-9]{1,2}[\/\-. ][0-9]{1,2}[\/\-. ][0-9]{2,4}|[0-9]{4}[\/\-. ][0-9]{1,2}[\/\-. ][0-9]{1,2}|[0-9]{1,2}[\/\-. ][0-9]{4}|[0-9]{1,2}\s*[A-Za-z]{3,9}\s*[0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4})/ig},
    ];
    for (const p of patterns) {
      let m: RegExpExecArray | null;
      while ((m = p.re.exec(t))) { const d = parseAnyDate(m[1]); if (d) push(p.type, d, m.index); }
    }

    // fallback: any dates in text
    const re = /\b(\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{1,2}[\/\-.]\d{4}|\d{1,2}\s*[A-Za-z]{3,9}\s*\d{2,4}|[A-Za-z]{3,9}\s*\d{4})\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) { const d = parseAnyDate(m[1]); if (d) push("any", d, m.index); }

    const exp = candidates.find(c=>c.type==="expiry")?.date || candidates.filter(c=>c.type==="any").sort((a,b)=>b.date.localeCompare(a.date))[0]?.date;
    const mfg = candidates.find(c=>c.type==="mfg")?.date || candidates.filter(c=>c.type==="any").sort((a,b)=>a.date.localeCompare(b.date))[0]?.date;
    if (exp) out.expiry = exp;
    if (mfg && mfg !== exp) out.mfg = mfg;
    // if only one any date and no labels, prefer as expiry
    const anys = candidates.filter(c=>c.type==="any");
    if (!out.expiry && !out.mfg && anys.length===1) out.expiry = anys[0].date;
    return out;
  }
  async function stopHtml5Qr() {
    try { if (html5Qr && html5Qr.isScanning) await html5Qr.stop(); } catch {}
    try { if (html5Qr) await html5Qr.clear(); } catch {}
    html5Qr = null;
  }

  function wireScan() {
    const video = root.querySelector<HTMLVideoElement>("#scan-video");
    const msg = root.querySelector<HTMLElement>("#scan-live-msg");
    const qrRegionId = "qr-reader-region";
    // ensure region exists
    let region = root.querySelector<HTMLElement>("#" + qrRegionId);
    if (!region && video) {
      region = document.createElement("div");
      region.id = qrRegionId;
      region.style.width = "100%";
      region.style.minHeight = "260px";
      video.parentElement?.insertBefore(region, video);
    }
    root.querySelector("#start-camera")?.addEventListener("click", async () => {
      stopCamera();
      stopLabelCamera();
      await stopHtml5Qr();
      try {
        if (video) { video.style.display = "none"; }
        if (!region) return;
        region.style.display = "block";
        html5Qr = new Html5Qrcode(qrRegionId);
        if (msg) msg.textContent = lang()==="en"?"Starting camera...":lang()==="kn"?"ಕ್ಯಾಮೆರಾ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ...":"कैमरा शुरू हो रहा है...";
        await html5Qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 280, height: 200 }, aspectRatio: 1.333334 },
          (decodedText, decodedResult) => {
            const format = (decodedResult as any)?.result?.format?.formatName || "barcode";
            if (msg) msg.textContent = tr("scan.codeDetected") + ".";
            stopHtml5Qr().then(()=>{ if(region) region.style.display="none"; showScanResult(decodedText, String(format)); });
          },
          () => {}
        );
        if (msg) msg.textContent = lang()==="en"?"Camera on. Point at barcode/QR.":lang()==="kn"?"ಕ್ಯಾಮೆರಾ ಚಾಲೂ. ಬಾರ್‌ಕೋಡ್/QR ಗೆ ತೋರಿಸಿ.":"कैमरा चालू है। बारकोड/QR की ओर करें।";
      } catch (e: any) {
        if (msg) msg.textContent = (lang()==="en"?"Camera not available. ":lang()==="kn"?"ಕ್ಯಾಮೆರಾ ಲಭ್ಯವಿಲ್ಲ. ":"कैमरा उपलब्ध नहीं। ") + (e?.message || "");
      }
    });
        root.querySelector("#capture-frame")?.addEventListener("click", async () => {
      // manual single-frame decode from the running html5-qrcode video
      const v = root.querySelector<HTMLVideoElement>("#qr-reader-region video") as HTMLVideoElement | null;
      if (!v || !v.videoWidth) {
        if (msg) msg.textContent = lang()==="en"?"Start camera first.":lang()==="kn"?"????? ???????? ??????????.":"???? ????? ???? ?????";
        return;
      }
      if (msg) msg.textContent = lang()==="en"?"Scanning frame...":lang()==="kn"?"?????? ???????? ?????????...":"????? ????? ?? ??? ??...";
      const found = await (async () => {
        // 1) BarcodeDetector
        const BD = (window as any).BarcodeDetector;
        if (BD) { try { const detector = new BD({ formats: ["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"] }); const codes = await detector.detect(v); if (codes && codes[0]?.rawValue) return { raw: codes[0].rawValue, format: codes[0].format || "barcode" }; } catch {} }
        // 2) capture frame to blob and use html5-qrcode scanFile (robust for 1D/QR)
        try {
          const canvas = document.createElement("canvas"); canvas.width=v.videoWidth; canvas.height=v.videoHeight;
          const ctx=canvas.getContext("2d"); if(ctx){
            ctx.drawImage(v,0,0);
            const blob: Blob | null = await new Promise(res => canvas.toBlob(res, "image/png"));
            if (blob) {
              const file = new File([blob], "frame.png", { type: "image/png" });
              const tempId = "qr-frame-temp";
              let el = document.getElementById(tempId);
              if (!el) { el = document.createElement("div"); el.id = tempId; el.style.display = "none"; document.body.appendChild(el); }
              const scanner = new Html5Qrcode(tempId);
              try {
                const text = await scanner.scanFile(file, false);
                try { await scanner.clear(); } catch {}
                if (text) return { raw: text, format: "barcode" };
              } catch { try { await scanner.clear(); } catch {} }
            }
            // 3) jsQR fallback (QR only)
            const img=ctx.getImageData(0,0,canvas.width,canvas.height);
            const code = jsQR(img.data,img.width,img.height);
            if (code && code.data) return { raw: code.data, format: "qr_code" };
          }
        } catch {}
        return null;
      })();
      if (found) { await stopHtml5Qr(); if(region) region.style.display="none"; if (msg) msg.textContent = tr("scan.codeDetected")+"."; showScanResult(found.raw, found.format); }
      else { if (msg) msg.textContent = lang()==="en"?"No code found. Try moving closer, better light, or use 'Upload barcode image'.":lang()==="kn"?"???? ????????. ?????? ????, ????? ????????, ???? '????????? ????? ???????? ????' ????.":"??? ???? ????? ??? ????, ????? ??????, ?? '?????? ???? ????? ????' ???????? ?????"; }
    });
    root.querySelector("#stop-camera")?.addEventListener("click", async () => {
      await stopHtml5Qr();
      stopCamera();
      if (region) region.style.display = "none";
      if (video) { video.style.display="none"; video.srcObject=null; }
      if (msg) msg.textContent = lang()==="en"?"Camera stopped.":lang()==="kn"?"ಕ್ಯಾಮೆರಾ ನಿಲ್ಲಿಸಲಾಗಿದೆ.":"कैमरा बंद हुआ।";
    });

    root.querySelector<HTMLInputElement>("#barcode-image")?.addEventListener("change", async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      if (msg) msg.textContent = lang()==="en"?"Reading barcode image...":lang()==="kn"?"ಬಾರ್‌ಕೋಡ್ ಚಿತ್ರ ಓದಲಾಗುತ್ತಿದೆ...":"बारकोड फोटो पढ़ी जा रही है...";
      const found = await decodeBarcodeFromImage(file);
      if (found) { if (msg) msg.textContent = tr("scan.codeDetected")+"."; showScanResult(found.raw, found.format); }
      else { if (msg) msg.textContent = lang()==="en"?"No barcode found in this image. Try a clearer image. (BarcodeDetector support depends on browser.)":lang()==="kn"?"ಈ ಚಿತ್ರದಲ್ಲಿ ಬಾರ್‌ಕೋಡ್ ಸಿಗಲಿಲ್ಲ. ಸ್ಪಷ್ಟ ಚಿತ್ರ ಪ್ರಯತ್ನಿಸಿ.":"इस फोटो में बारकोड नहीं मिला। साफ फोटो आज़माएँ।"; }
      input.value = "";
    });

        async function handleExpiryPhoto(file: File) {
      const pmsg = root.querySelector<HTMLElement>("#photo-scan-msg");
      if (pmsg) pmsg.textContent = lang()==="en"?"Reading label photo...":lang()==="kn"?"????? ???? ????????????...":"???? ???? ???? ?? ??? ??...";
      try {
        const items = await scanPhoto(file, "one");
        const it = items?.[0];
        if (it) {
          let expiry = it.expiry || it.expiryDate || "";
          const mfg = it.mfg || it.mfgDate || "";
          const months = Number(it.months || 0);
          if (!expiry && mfg && months > 0) {
            expiry = expiryFromMfg(mfg, Math.round(months * 30)) || "";
          }
          if (pmsg) pmsg.textContent = expiry
            ? (lang()==="en"?"Date found. Opening form to confirm...":lang()==="kn"?"?????? ????????. ?????????? ?????? ???????????????...":"????? ??? ??? ?????? ?? ??? ????? ??? ??? ??...")
            : (lang()==="en"?"Photo read, but no clear date found. Fill it in manually.":lang()==="kn"?"???? ????????, ???? ?????? ?????? ????????. ?????? ????? ????.":"???? ??? ?? ??, ????? ??? ????? ???? ????? ??? ?? ?????");
          openAdd({ name: it.name || "", expiryDate: expiry, mfgDate: mfg, category: (it.category || "other") as Category, shelfLifeDays: months > 0 ? Math.round(months * 30) : undefined });
          const sm = root.querySelector<HTMLElement>("#scan-msg");
          if (sm) sm.textContent = expiry
            ? (lang()==="en"?"Expiry/MFG detected from photo. Please confirm and save.":lang()==="kn"?"???????? ????/MFG ???????????. ???????? ????????? ????? ?????.":"???? ?? ?????????/MFG ??? ??? ????? ?????? ??? ?????")
            : (lang()==="en"?"No clear date found. Fill it in manually.":lang()==="kn"?"?????? ?????? ????????. ?????? ????? ????.":"??? ????? ???? ????? ??? ?? ?????");
        } else {
          if (pmsg) pmsg.textContent = lang()==="en"?"No date found. Try a closer, brighter photo.":lang()==="kn"?"?????? ????????. ???????, ????????? ???? ??????????.":"????? ???? ????? ??? ??, ??? ????? ??? ???? ????";
        }
      } catch (err: any) {
        if (pmsg) pmsg.textContent = lang()==="en"?"Photo scan unavailable (backend/Gemini needed). Add manually.":lang()==="kn"?"???? ???????? ????????? (backend/Gemini ????). ?????? ??????.":"???? ????? ?????? ???? (backend/Gemini ?????)? ??? ?? ???????";
      }
    }
    root.querySelector<HTMLInputElement>("#expiry-photo")?.addEventListener("change", async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      await handleExpiryPhoto(file);
      input.value = "";
    });
    root.querySelector<HTMLInputElement>("#expiry-photo-camera")?.addEventListener("change", async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      await handleExpiryPhoto(file);
      input.value = "";
    });

    // Live label camera (for printed MFG/expiry) - live OCR + capture
    const labelVideo = root.querySelector<HTMLVideoElement>("#label-video");
    const pmsgEl = () => root.querySelector<HTMLElement>("#photo-scan-msg");

    function preprocessCanvas(src: HTMLCanvasElement) {
      const c = document.createElement("canvas");
      c.width = src.width; c.height = src.height;
      const ctx = c.getContext("2d");
      if (!ctx) return src;
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0,0,c.width,c.height);
      const d = img.data;
      for (let i=0;i<d.length;i+=4) {
        const gray = 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
        const contrast = 1.4; // boost
        let v = ((gray - 128) * contrast) + 128;
        v = Math.max(0, Math.min(255, v));
        d[i]=d[i+1]=d[i+2]=v;
      }
      ctx.putImageData(img,0,0);
      return c;
    }

    async function ocrFrame(): Promise<{expiry?:string;mfg?:string;raw?:string} | null> {
      if (!labelVideo || !labelVideo.videoWidth) return null;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1400 / labelVideo.videoWidth);
      canvas.width = Math.floor(labelVideo.videoWidth * scale);
      canvas.height = Math.floor(labelVideo.videoHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(labelVideo, 0, 0, canvas.width, canvas.height);
      const pre = preprocessCanvas(canvas);
      const blob: Blob | null = await new Promise(res => pre.toBlob(res, "image/png"));
      if (!blob) return null;
      const { data } = await Tesseract.recognize(blob, "eng");
      const text = data?.text || "";
      const dates = parseDateFromText(text);
      if (dates.expiry || dates.mfg) return { ...dates, raw: text };
      return null;
    }

    async function captureAndReadLabel() {
      if (!labelVideo || !labelVideo.videoWidth || !labelStream) {
        const pm = pmsgEl(); if (pm) pm.textContent = lang()==="en"?"Start label camera first.":lang()==="kn"?"????? ????? ???????? ??????????.":"???? ???? ????? ???? ?????";
        return;
      }
      const pm = pmsgEl(); if (pm) pm.textContent = lang()==="en"?"Reading label...":lang()==="kn"?"????? ????????????...":"???? ???? ?? ??? ??...";
      try {
        const canvas = document.createElement("canvas");
        canvas.width = labelVideo.videoWidth; canvas.height = labelVideo.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no canvas");
        ctx.drawImage(labelVideo, 0, 0);
        const blob: Blob | null = await new Promise(res => canvas.toBlob(res, "image/jpeg", 0.92));
        if (!blob) throw new Error("capture failed");
        const file = new File([blob], "label.jpg", { type: "image/jpeg" });

        // try backend first
        try {
          const items = await scanPhoto(file, "one");
          const it = items?.[0];
          if (it && (it.expiry || it.expiryDate || it.mfg || it.mfgDate || it.name)) {
            stopLabelCamera();
            let expiry = it.expiry || it.expiryDate || "";
            const mfg = it.mfg || it.mfgDate || "";
            const months = Number(it.months || 0);
            if (!expiry && mfg && months > 0) expiry = expiryFromMfg(mfg, Math.round(months * 30)) || "";
            const pm2 = pmsgEl(); if (pm2) pm2.textContent = expiry ? (lang()==="en"?"Date found from label. Check and save.":lang()==="kn"?"?????????? ?????? ????????. ????????? ?????.":"???? ?? ????? ??? ??? ?????? ??? ?????") : (lang()==="en"?"Label read. Confirm details.":lang()==="kn"?"????? ????????. ???? ?????????.":"???? ??? ????? ????? ???????");
            openAdd({ name: it.name || "", expiryDate: expiry, mfgDate: mfg, category: (it.category || "other") as Category, shelfLifeDays: months > 0 ? Math.round(months * 30) : undefined });
            return;
          }
        } catch {}

        // fallback: client-side OCR
        const pm3 = pmsgEl(); if (pm3) pm3.textContent = lang()==="en"?"Reading text from label (OCR)...":lang()==="kn"?"?????????? ???? ???????????? (OCR)...":"???? ?? ??????? ???? ?? ??? ?? (OCR)...";
        const pre = preprocessCanvas(canvas);
        const blob2: Blob | null = await new Promise(res => pre.toBlob(res, "image/png"));
        const { data } = await Tesseract.recognize(blob2 || blob, "eng");
        const text = (data?.text || "").replace(/[Oo]/g, (c, i, str) => { return c; });
        const dates = parseDateFromText(text);
        if (dates.expiry || dates.mfg) {
          stopLabelCamera();
          let expiry = dates.expiry || "";
          const pm4 = pmsgEl(); if (pm4) pm4.textContent = lang()==="en"?"Date detected from label. Check and save.":lang()==="kn"?"?????????? ?????? ???????????. ????????? ?????.":"???? ?? ????? ??? ??? ?????? ??? ?????";
          openAdd({ name: "", expiryDate: expiry, mfgDate: dates.mfg || "", category: "other" });
          return;
        }
        const pm5 = pmsgEl(); if (pm5) pm5.textContent = lang()==="en"?"No clear MFG/expiry date found. Move closer to the date and try again.":lang()==="kn"?"?????? MFG/???? ?????? ????????. ?????????? ?????????? ????? ??????????.":"??? MFG/????????? ????? ???? ????? ????? ?? ??? ???? ??? ????? ?????";
      } catch (err: any) {
        const pm2 = pmsgEl(); if (pm2) pm2.textContent = lang()==="en"?"Could not read label. Try again with better light.":lang()==="kn"?"????? ???? ?????????????. ????? ?????????? ????? ??????????.":"???? ???? ??? ???? ????? ????? ??? ??? ????? ?????";
      }
    }

    root.querySelector("#start-label-camera")?.addEventListener("click", async () => {
      stopCamera();
      await stopHtml5Qr();
      stopLabelCamera();
      try {
        labelStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
        if (labelVideo) { labelVideo.srcObject = labelStream; labelVideo.style.display = "block"; await labelVideo.play(); }
        const pm = pmsgEl(); if (pm) pm.textContent = lang()==="en"?"Label camera on. Point at MFG/Expiry date ? auto-reading...":lang()==="kn"?"????? ???????? ???. MFG/???? ?????????? ?????? ? ????? ????????????...":"???? ????? ????? MFG/????????? ????? ?? ???? ? ????-?? ??? ??? ??...";
        // live auto-read every 3s
        labelScanTimer = window.setInterval(async () => {
          if (labelScanning || !labelVideo || !labelVideo.videoWidth) return;
          labelScanning = true;
          try {
            const result = await ocrFrame();
            if (result && (result.expiry || result.mfg)) {
              stopLabelCamera();
              const pm2 = pmsgEl(); if (pm2) pm2.textContent = lang()==="en"?"Date detected from label. Check and save.":lang()==="kn"?"?????????? ?????? ???????????. ????????? ?????.":"???? ?? ????? ??? ??? ?????? ??? ?????";
              openAdd({ name: "", expiryDate: result.expiry || "", mfgDate: result.mfg || "", category: "other" });
            }
          } catch {}
          labelScanning = false;
        }, 3000);
      } catch (e: any) {
        const pm = pmsgEl(); if (pm) pm.textContent = (lang()==="en"?"Camera not available. ":lang()==="kn"?"???????? ?????????. ":"????? ?????? ????? ") + (e?.message || "");
      }
    });
    root.querySelector("#capture-label")?.addEventListener("click", async () => {
      await captureAndReadLabel();
    });
    root.querySelector("#stop-label-camera")?.addEventListener("click", () => {
      stopLabelCamera();
      const pm = pmsgEl(); if (pm) pm.textContent = lang()==="en"?"Label camera stopped.":lang()==="kn"?"????? ???????? ?????????????.":"???? ????? ??? ????";
    });
  }

  // ---- add/edit sheet ----
  function renderSheet(prefill?: Partial<Item>) {
    const item = editing;
    const sheet = root.querySelector<HTMLElement>("#sheet")!;
    sheet.classList.add("show");
    const cats: Category[] = ["pouch","carton","bottle","jar","medicine_strip","tube","other"];
    sheet.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true">
        <h2>${esc(item ? tr("action.edit") : tr("action.add"))}</h2>
        <div class="field"><label>${esc(tr("field.name"))}</label><input id="f-name" value="${esc(item?.name ?? prefill?.name ?? "")}" placeholder="${esc(lang()==="en"?"e.g. Milk, Paracetamol":lang()==="kn"?"ಉದಾ. ಹಾಲು, ಪ್ಯಾರಾಸಿಟಮಾಲ್":"जैसे दूध, पैरासिटामोल")}" /></div>
        <div class="row">
          <div class="field"><label>${esc(tr("field.category"))}</label>
            <select id="f-cat">${cats.map(c=>`<option value="${c}" ${(item?.category??prefill?.category??"other")===c?"selected":""}>${esc(tr("cat."+c))}</option>`).join("")}</select>
          </div>
          <div class="field"><label>${esc(tr("field.qty"))}</label><input id="f-qty" type="number" min="1" value="${item?.quantity ?? prefill?.quantity ?? 1}" /></div>
        </div>
        <div class="row">
          <div class="field"><label>${esc(tr("field.expiry"))}</label><input id="f-exp" type="date" value="${esc(item?.expiryDate ?? prefill?.expiryDate ?? "")}" /></div>
          <div class="field"><label>${esc(tr("field.batch"))}</label><input id="f-batch" value="${esc(item?.batch ?? prefill?.batch ?? "")}" /></div>
        </div>
        <div class="row">
          <div class="field"><label>${esc(tr("field.mfg"))}</label><input id="f-mfg" type="date" value="${esc(item?.mfgDate ?? prefill?.mfgDate ?? "")}" /></div>
          <div class="field"><label>${esc(tr("field.shelfLife"))}</label><input id="f-life" type="number" min="0" value="${item?.shelfLifeDays ?? ""}" placeholder="${esc(lang()==="en"?"Days":lang()==="kn"?"ದಿನಗಳು":"दिन")}" /></div>
        </div>
        <div class="field"><label>${esc(tr("scan.photoLabel"))}</label><input id="f-photo" type="file" accept="image/*" /></div>
        <p id="scan-msg" class="muted">${esc(tr("scan.confirm"))} Dates are never guessed.</p>
        <div class="actions">
          <button class="btn primary" id="f-save" type="button">${esc(tr("action.save"))}</button>
          ${item ? `<button class="btn" id="f-delete" type="button" style="color:#B9301F;border-color:#ecd6d3;">${esc(tr("action.delete"))}</button>` : ""}
          <button class="btn" id="f-cancel" type="button">${esc(tr("action.cancel"))}</button>
        </div>
      </div>`;
    sheet.onclick = (e) => { if (e.target === sheet) closeSheet(); };
    sheet.querySelector("#f-cancel")?.addEventListener("click", closeSheet);
    sheet.querySelector("#f-delete")?.addEventListener("click", () => { if (item) { dispatch({ type:"delete", id:item.id }); closeSheet(); } });
    sheet.querySelector<HTMLInputElement>("#f-photo")?.addEventListener("change", async (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      const msg = sheet.querySelector<HTMLElement>("#scan-msg");
      if (msg) msg.textContent = "Reading photo...";
      try {
        const items = await scanPhoto(file, "one");
        const it = items?.[0];
        if (it) {
          const name = sheet.querySelector<HTMLInputElement>("#f-name");
          const exp = sheet.querySelector<HTMLInputElement>("#f-exp");
          const mfg = sheet.querySelector<HTMLInputElement>("#f-mfg");
          const life = sheet.querySelector<HTMLInputElement>("#f-life");
          const cat = sheet.querySelector<HTMLSelectElement>("#f-cat");
          const mfgVal = it.mfg || it.mfgDate || "";
          const months = Number(it.months || 0);
          let expiryVal = it.expiry || it.expiryDate || "";
          if (!expiryVal && mfgVal && months > 0) expiryVal = expiryFromMfg(mfgVal, Math.round(months * 30)) || "";
          if (name && it.name) name.value = it.name;
          if (exp && expiryVal) exp.value = expiryVal;
          if (mfg && mfgVal) mfg.value = mfgVal;
          if (life && months > 0) life.value = String(Math.round(months * 30));
          if (cat && it.category && ["pouch","carton","bottle","jar","medicine_strip","tube","other"].includes(it.category)) cat.value = it.category;
          if (msg) msg.textContent = expiryVal ? (lang()==="en"?"Expiry/MFG detected. Please confirm and save.":lang()==="kn"?"????/MFG ???????????. ????????? ????? ?????.":"?????????/MFG ??? ??? ?????? ??? ?????") : (lang()==="en"?"No clear date found. Fill it in manually.":lang()==="kn"?"?????? ?????? ????????. ?????? ????? ????.":"??? ????? ???? ????? ??? ?? ?????");
        } else { if (msg) msg.textContent = lang()==="en"?"No date found. Try a closer, brighter photo.":lang()==="kn"?"?????? ????????. ???????, ????????? ???? ??????????.":"????? ???? ????? ??? ??, ??? ????? ??? ???? ????"; }
      } catch (err: any) { if (msg) msg.textContent = "Photo scan unavailable (backend/Gemini needed). Add details manually."; }
      input.value = "";
    });
    sheet.querySelector("#f-save")?.addEventListener("click", () => {
      const name = (root.querySelector<HTMLInputElement>("#f-name")?.value || "").trim();
      const category = (root.querySelector<HTMLSelectElement>("#f-cat")?.value || "other") as Category;
      const qty = Math.max(1, Number(root.querySelector<HTMLInputElement>("#f-qty")?.value || 1));
      let expiryDate = root.querySelector<HTMLInputElement>("#f-exp")?.value || "";
      const batch = (root.querySelector<HTMLInputElement>("#f-batch")?.value || "").trim();
      const mfg = root.querySelector<HTMLInputElement>("#f-mfg")?.value || "";
      const life = Number(root.querySelector<HTMLInputElement>("#f-life")?.value || 0);
      if (!expiryDate && mfg && life > 0) expiryDate = expiryFromMfg(mfg, life) || "";
      if (!name || !expiryDate) return;
      if (item) {
        dispatch({ type: "edit", item: { ...item, name, category, quantity: qty, expiryDate, batch, mfgDate: mfg || undefined, shelfLifeDays: life || undefined, updatedAt: new Date().toISOString() } });
      } else {
        dispatch({ type: "add", item: newItem({ name, category, quantity: qty, expiryDate, batch, mfgDate: mfg || undefined, shelfLifeDays: life || undefined }) });
      }
      closeSheet();
    });
  }

  subscribe(() => render());
  render();
}
