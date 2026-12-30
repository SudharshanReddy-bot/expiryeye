import type { Item, Category } from "../domain/types";
import { daysLeft, statusFor, formatDate, expiryFromMfg, todayISO } from "../domain/date";
import { t, type Lang } from "../i18n/i18n";
import { getState, subscribe, dispatch, newItem, visibleItems } from "../store/store";
import { scanPhoto } from "../api/client";

type Filter = "all" | "expired" | "soon" | "safe";

export function mountApp(root: HTMLElement) {
  let filter: Filter = "all";
  let editing: Item | null = null;
  let showAdd = false;
  let lastUndoId: string | null = null;
  let toastTimer: number | null = null;

  function lang(): Lang { return getState().lang; }
  function tr(key: string, vars?: Record<string, string | number>) { return t(lang(), key, vars); }
  function esc(s: unknown) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function statusOf(item: Item) {
    return statusFor(item.expiryDate, getState().settings.soonDays, todayISO());
  }

  function showToast(label: string, undoId?: string) {
    lastUndoId = undoId || null;
    const el = root.querySelector<HTMLElement>("#toast");
    if (!el) return;
    el.innerHTML = `<span>${esc(label)}</span>${undoId ? `<button id="undo-btn" type="button">${esc(tr("action.undo"))}</button>` : ""}`;
    el.classList.add("show");
    el.querySelector("#undo-btn")?.addEventListener("click", () => {
      if (lastUndoId) dispatch({ type: "undo", id: lastUndoId });
      lastUndoId = null;
      el.classList.remove("show");
    });
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { el.classList.remove("show"); lastUndoId = null; }, 5000);
  }

  function consume(id: string, mode: "ate" | "threw") {
    const item = getState().items.find((i) => i.id === id);
    if (!item || item.quantity <= 0) return;
    dispatch({ type: "consume", id, mode, qty: 1 });
    showToast(mode === "ate" ? tr("action.ate") : tr("action.threw"), id);
  }

  function closeSheet() {
    showAdd = false; editing = null;
    const el = root.querySelector<HTMLElement>("#sheet");
    if (el) { el.classList.remove("show"); el.innerHTML = ""; }
  }

  function openAdd(prefill?: Partial<Item>) { editing = null; showAdd = true; renderSheet(prefill); }
  function openEdit(item: Item) { editing = item; showAdd = true; renderSheet(item); }

  function filteredItems() {
    const items = visibleItems(getState()).slice().sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    if (filter === "all") return items;
    return items.filter((i) => statusOf(i) === filter);
  }

  function counts() {
    const items = visibleItems(getState());
    let expired = 0, soon = 0, safe = 0;
    for (const it of items) {
      const st = statusOf(it);
      if (st === "expired") expired++; else if (st === "soon") soon++; else safe++;
    }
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
              <p>Track expiry dates before they surprise you.</p>
            </div>
          </div>
          <div class="top-actions">
            <div class="lang" aria-label="${esc(tr("lang.label"))}">
              ${(["en","kn","hi"] as Lang[]).map(l => `<button type="button" data-lang="${l}" class="${s.lang===l?"active":""}">${l==="en"?"English":l==="kn"?"ಕನ್ನಡ":"हिन्दी"}</button>`).join("")}
            </div>
            <button class="btn primary" id="add-top" type="button">${esc(tr("action.add"))}</button>
          </div>
        </header>

        <section class="hero">
          <div class="hero-card">
            <div class="eyebrow">Home food & product tracker</div>
            <h2>Know what to <em>use first.</em></h2>
            <p class="sub">Keep groceries, medicines, and household items in one clear place. See what’s expiring soon and avoid waste.</p>
            <div class="hero-actions">
              <button class="btn primary" id="add-hero" type="button">${esc(tr("action.add"))}</button>
              <button class="btn soft" id="scan-hero" type="button">Scan / Upload label</button>
            </div>
          </div>
          <div class="summary">
            <h3>Overview</h3>
            <div class="stats">
              <div class="stat expired"><div class="num">${c.expired}</div><div class="label">${esc(tr("status.expired"))}</div></div>
              <div class="stat soon"><div class="num">${c.soon}</div><div class="label">${esc(tr("status.soon"))}</div></div>
              <div class="stat safe"><div class="num">${c.safe}</div><div class="label">${esc(tr("status.safe"))}</div></div>
            </div>
            <p class="muted" style="margin-top:14px;">${c.total} item${c.total===1?"":"s"} tracked. Dates are never guessed.</p>
          </div>
        </section>

        <div class="section-head">
          <div>
            <h3>Your items</h3>
            <p>Sorted by expiry date. Use the earliest ones first.</p>
          </div>
          <div class="filters">
            ${(["all","expired","soon","safe"] as Filter[]).map(f => `<button class="filter ${filter===f?"active":""}" data-filter="${f}" type="button">${f==="all"?"All":esc(tr(`status.${f}`))}</button>`).join("")}
          </div>
        </div>

        ${items.length === 0 ? `
          <div class="empty">
            <strong>${esc(tr("rack.empty"))}</strong>
            Add your first product to start tracking.
          </div>
        ` : `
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
          </div>
        `}
      </div>

      <div class="sheet-backdrop" id="sheet"></div>
      <div class="toast" id="toast"></div>
    `;

    root.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach(btn => btn.addEventListener("click", () => dispatch({ type:"setLang", lang: btn.dataset.lang as Lang })));
    root.querySelector("#add-top")?.addEventListener("click", () => openAdd());
    root.querySelector("#add-hero")?.addEventListener("click", () => openAdd());
    root.querySelector("#scan-hero")?.addEventListener("click", () => openAdd());
    root.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach(btn => btn.addEventListener("click", () => { filter = (btn.dataset.filter as Filter) || "all"; render(); }));
    root.querySelectorAll<HTMLButtonElement>("[data-edit]").forEach(btn => btn.addEventListener("click", () => { const item = getState().items.find(i=>i.id===btn.dataset.edit); if(item) openEdit(item); }));
    root.querySelectorAll<HTMLButtonElement>("[data-ate]").forEach(btn => btn.addEventListener("click", () => consume(btn.dataset.ate!, "ate")));
    root.querySelectorAll<HTMLButtonElement>("[data-threw]").forEach(btn => btn.addEventListener("click", () => consume(btn.dataset.threw!, "threw")));
  }

  function renderSheet(prefill?: Partial<Item>) {
    const item = editing;
    const sheet = root.querySelector<HTMLElement>("#sheet")!;
    sheet.classList.add("show");
    const cats: Category[] = ["pouch","carton","bottle","jar","medicine_strip","tube","other"];
    sheet.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true">
        <h2>${esc(item ? tr("action.edit") : tr("action.add"))}</h2>
        <div class="field"><label>${esc(tr("field.name"))}</label><input id="f-name" value="${esc(item?.name ?? prefill?.name ?? "")}" placeholder="e.g. Milk, Paracetamol" /></div>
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
          <div class="field"><label>${esc(tr("field.mfg"))}</label><input id="f-mfg" type="date" value="${esc(item?.mfgDate ?? "")}" /></div>
          <div class="field"><label>${esc(tr("field.shelfLife"))}</label><input id="f-life" type="number" min="0" value="${item?.shelfLifeDays ?? ""}" placeholder="Days" /></div>
        </div>
        <div class="field"><label>Photo (expiry label)</label><input id="f-photo" type="file" accept="image/*" /></div>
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
          if (name && it.name) name.value = it.name;
          if (exp && (it.expiry || it.expiryDate)) exp.value = it.expiry || it.expiryDate;
          if (mfg && (it.mfg || it.mfgDate)) mfg.value = it.mfg || it.mfgDate;
          if (life && it.months) life.value = String(Math.round(Number(it.months) * 30));
          if (cat && it.category && ["pouch","carton","bottle","jar","medicine_strip","tube","other"].includes(it.category)) cat.value = it.category;
          const foundDate = it.expiry || it.expiryDate;
          if (msg) msg.textContent = foundDate ? "Date found. Check before saving." : "No clear date found. Fill it in manually.";
        } else {
          if (msg) msg.textContent = "No date found. Try a closer, brighter photo.";
        }
      } catch (err: any) {
        if (msg) msg.textContent = "Photo scan unavailable (backend needed). Add details manually.";
      }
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
