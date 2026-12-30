(function(){const s=document.createElement("link").relList;if(s&&s.supports&&s.supports("modulepreload"))return;for(const l of document.querySelectorAll('link[rel="modulepreload"]'))d(l);new MutationObserver(l=>{for(const y of l)if(y.type==="childList")for(const g of y.addedNodes)g.tagName==="LINK"&&g.rel==="modulepreload"&&d(g)}).observe(document,{childList:!0,subtree:!0});function n(l){const y={};return l.integrity&&(y.integrity=l.integrity),l.referrerPolicy&&(y.referrerPolicy=l.referrerPolicy),l.crossOrigin==="use-credentials"?y.credentials="include":l.crossOrigin==="anonymous"?y.credentials="omit":y.credentials="same-origin",y}function d(l){if(l.ep)return;l.ep=!0;const y=n(l);fetch(l.href,y)}})();function S(t=new Date){const s=t.getFullYear(),n=String(t.getMonth()+1).padStart(2,"0"),d=String(t.getDate()).padStart(2,"0");return`${s}-${n}-${d}`}function C(t){const s=/^(\d{4})-(\d{2})-(\d{2})$/.exec(t);if(!s)return null;const n=new Date(Number(s[1]),Number(s[2])-1,Number(s[3]));return n.getFullYear()!==Number(s[1])||n.getMonth()!==Number(s[2])-1||n.getDate()!==Number(s[3])?null:n}function G(t,s=S()){const n=C(s),d=C(t);if(!n||!d)return null;const l=1440*60*1e3;return Math.round((d.getTime()-n.getTime())/l)}function Q(t,s,n=S()){const d=G(t,n);return d===null?"safe":d<0?"expired":d<=s?"soon":"safe"}function fe(t,s){const n=C(t);return!n||!Number.isFinite(s)?null:(n.setDate(n.getDate()+Math.max(0,Math.round(s))),S(n))}function pe(t,s){const n=C(t);if(!n)return t||"";const d=s==="kn"?"kn-IN":s==="hi"?"hi-IN":"en-IN";return new Intl.DateTimeFormat(d,{day:"2-digit",month:"short",year:"numeric"}).format(n)}const K={en:{"app.name":"ExpiryEye","nav.list":"List","nav.scan":"Scan","nav.more":"More","rack.empty":"Scan your first item","rack.emptySub":"Add a packet to see it on the shelf.","slider.label":"Preview day","slider.today":"Today","slider.days":"+{n} days","status.expired":"Expired","status.soon":"Expiring soon","status.safe":"Safe","days.expiredAgo":"Expired {n}d ago","days.today":"Expires today","days.tomorrow":"1 day left","days.left":"{n} days left","action.ate":"Ate it","action.threw":"Threw it","action.undo":"Undo","action.add":"Add item","action.edit":"Edit","action.delete":"Delete","action.save":"Save","action.cancel":"Cancel","action.confirm":"Confirm","field.name":"Product name","field.category":"Category","field.expiry":"Expiry date","field.mfg":"Manufacturing date","field.shelfLife":"Shelf life (days)","field.qty":"Quantity","field.batch":"Batch","sheet.details":"Item details","scan.title":"Scan product","scan.manual":"Add manually","scan.confirm":"Confirm before saving","list.title":"All items","more.title":"More","lang.label":"Language","cat.pouch":"Pouch","cat.carton":"Carton","cat.bottle":"Bottle","cat.jar":"Jar","cat.medicine_strip":"Medicine strip","cat.tube":"Tube","cat.other":"Other","tray.expired":"Expired tray"},kn:{"app.name":"ExpiryEye","nav.list":"ಪಟ್ಟಿ","nav.scan":"ಸ್ಕ್ಯಾನ್","nav.more":"ಇನ್ನಷ್ಟು","rack.empty":"ನಿಮ್ಮ ಮೊದಲ ವಸ್ತುವನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ","rack.emptySub":"ಶೆಲ್ಫ್ ಮೇಲೆ ನೋಡಲು ಒಂದು ವಸ್ತು ಸೇರಿಸಿ.","slider.label":"ದಿನ ಮುನ್ನೋಟ","slider.today":"ಇಂದು","slider.days":"+{n} ದಿನ","status.expired":"ಅವಧಿ ಮುಗಿದಿದೆ","status.soon":"ಶೀಘ್ರ ಅವಧಿ ಮುಗಿಯುತ್ತದೆ","status.safe":"ಸುರಕ್ಷಿತ","days.expiredAgo":"{n} ದಿನ ಹಿಂದೆ ಅವಧಿ ಮುಗಿದಿದೆ","days.today":"ಇಂದು ಅವಧಿ ಮುಗಿಯುತ್ತದೆ","days.tomorrow":"1 ದಿನ ಉಳಿದಿದೆ","days.left":"{n} ದಿನ ಉಳಿದಿದೆ","action.ate":"ತಿಂದು ಮುಗಿಸಿದ್ದೇನೆ","action.threw":"ಎಸೆದಿದ್ದೇನೆ","action.undo":"ರದ್ದುಮಾಡಿ","action.add":"ವಸ್ತು ಸೇರಿಸಿ","action.edit":"ಸಂಪಾದಿಸಿ","action.delete":"ಅಳಿಸಿ","action.save":"ಉಳಿಸಿ","action.cancel":"ರದ್ದು","action.confirm":"ದೃಢೀಕರಿಸಿ","field.name":"ಉತ್ಪನ್ನದ ಹೆಸರು","field.category":"ವರ್ಗ","field.expiry":"ಅವಧಿ ದಿನಾಂಕ","field.mfg":"ತಯಾರಿಕೆಯ ದಿನಾಂಕ","field.shelfLife":"ಶೆಲ್ಫ್ ಲೈಫ್ (ದಿನಗಳು)","field.qty":"ಪ್ರಮಾಣ","field.batch":"ಬ್ಯಾಚ್","sheet.details":"ವಸ್ತು ವಿವರಗಳು","scan.title":"ಉತ್ಪನ್ನ ಸ್ಕ್ಯಾನ್","scan.manual":"ಕೈಯಿಂದ ಸೇರಿಸಿ","scan.confirm":"ಉಳಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ","list.title":"ಎಲ್ಲಾ ವಸ್ತುಗಳು","more.title":"ಇನ್ನಷ್ಟು","lang.label":"ಭಾಷೆ","cat.pouch":"ಪೌಚ್","cat.carton":"ಕಾರ್ಟನ್","cat.bottle":"ಬಾಟಲ್","cat.jar":"ಜಾರ್","cat.medicine_strip":"ಔಷಧ ಪಟ್ಟಿಯು","cat.tube":"ಟ್ಯೂಬ್","cat.other":"ಇತರೆ","tray.expired":"ಅವಧಿ ಮುಗಿದ ಟ್ರೇ"},hi:{"app.name":"ExpiryEye","nav.list":"सूची","nav.scan":"स्कैन","nav.more":"और","rack.empty":"अपना पहला सामान स्कैन करें","rack.emptySub":"शेल्फ पर देखने के लिए एक सामान जोड़ें।","slider.label":"दिन का पूर्वावलोकन","slider.today":"आज","slider.days":"+{n} दिन","status.expired":"एक्सपायर हो चुका","status.soon":"जल्द एक्सपायर होगा","status.safe":"सुरक्षित","days.expiredAgo":"{n} दिन पहले एक्सपायर हुआ","days.today":"आज एक्सपायर होगा","days.tomorrow":"1 दिन बाकी","days.left":"{n} दिन बाकी","action.ate":"खा लिया","action.threw":"फेंक दिया","action.undo":"वापस लें","action.add":"सामान जोड़ें","action.edit":"बदलें","action.delete":"हटाएं","action.save":"सेव करें","action.cancel":"रद्द करें","action.confirm":"पक्का करें","field.name":"उत्पाद का नाम","field.category":"श्रेणी","field.expiry":"एक्सपायरी तारीख","field.mfg":"निर्माण तारीख","field.shelfLife":"शेल्फ लाइफ (दिन)","field.qty":"मात्रा","field.batch":"बैच","sheet.details":"सामान विवरण","scan.title":"उत्पाद स्कैन करें","scan.manual":"हाथ से जोड़ें","scan.confirm":"सेव करने से पहले जांचें","list.title":"सभी सामान","more.title":"और","lang.label":"भाषा","cat.pouch":"पाउच","cat.carton":"डिब्बा","cat.bottle":"बोतल","cat.jar":"जार","cat.medicine_strip":"दवा की पट्टी","cat.tube":"ट्यूब","cat.other":"अन्य","tray.expired":"एक्सपायर ट्रे"}};function ye(t,s,n){const d=K[t][s]??K.en[s]??s;return n?d.replace(/\{(\w+)\}/g,(l,y)=>String(n[y]??"")):d}const W="expiryeye_state_v1",T={items:[],lang:"en",settings:{soonDays:3}};let k=me();const P=new Set;function I(){return"i_"+Math.random().toString(36).slice(2,10)+Date.now().toString(36)}function me(){try{const t=localStorage.getItem(W);if(!t)return structuredClone(T);const s=JSON.parse(t);return!s||!Array.isArray(s.items)?structuredClone(T):{items:s.items,lang:["en","kn","hi"].includes(s.lang)?s.lang:"en",settings:{soonDays:Number(s.settings?.soonDays)>0?Number(s.settings.soonDays):3}}}catch{return structuredClone(T)}}function ve(){localStorage.setItem(W,JSON.stringify(k))}function ge(){for(const t of P)t(k)}function b(){return k}function he(t){return P.add(t),()=>P.delete(t)}function x(t){k=be(k,t),ve(),ge()}function be(t,s){switch(s.type){case"hydrate":return s.state;case"setLang":return{...t,lang:s.lang};case"setSoonDays":return{...t,settings:{...t.settings,soonDays:Math.max(1,Math.min(365,Math.round(s.days)))}};case"add":return{...t,items:[...t.items,s.item]};case"edit":return{...t,items:t.items.map(n=>n.id===s.item.id?s.item:n)};case"delete":return{...t,items:t.items.filter(n=>n.id!==s.id)};case"consume":return{...t,items:t.items.flatMap(n=>{if(n.id!==s.id)return[n];const d=Math.max(1,Math.round(s.qty)),l=n.quantity-d,y={id:I(),at:new Date().toISOString(),action:s.mode,qty:d};return l>0?[{...n,quantity:l,updatedAt:new Date().toISOString(),history:[...n.history,y]}]:[{...n,quantity:0,updatedAt:new Date().toISOString(),history:[...n.history,y]}]})};case"undo":return{...t,items:t.items.map(n=>{if(n.id!==s.id)return n;const d=n.history[n.history.length-1];if(!d||d.action!=="ate"&&d.action!=="threw")return n;const l=n.quantity+(d.qty||1),y={id:I(),at:new Date().toISOString(),action:"undo",qty:d.qty};return{...n,quantity:l,updatedAt:new Date().toISOString(),history:[...n.history.slice(0,-1),y]}}).filter(n=>n.quantity>0||n.history.length>0)};default:return t}}function we(t){const s=new Date().toISOString();return{id:I(),name:t.name?.trim()||"Item",category:t.category||"other",expiryDate:t.expiryDate||S(),mfgDate:t.mfgDate,shelfLifeDays:t.shelfLifeDays,batch:t.batch,quantity:Math.max(1,Math.round(t.quantity||1)),unitLabel:t.unitLabel,createdAt:s,updatedAt:s,history:[{id:I(),at:s,action:"added"}]}}function O(t){return t.items.filter(s=>s.quantity>0)}const xe={},Se=xe?.VITE_API_BASE||"",$e=typeof window<"u"&&window.location.port==="5173",qe=Se||($e?"http://127.0.0.1:8000":"");async function Y(t,s="many"){const n=new FormData;n.append("photo",t),n.append("mode",s);const d=await fetch(qe+"/api/scan/photo",{method:"POST",body:n,credentials:"include"}),l=await d.json();if(!d.ok)throw new Error(l?.detail||"Scan failed");return l.items}function De(t){let s="all",n="items",d=null,l=null,y=null,g=null,w=null;function D(){return b().lang}function c(e,a){return ye(D(),e,a)}function r(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function A(e){return Q(e.expiryDate,b().settings.soonDays,S())}function _(){d=null;const e=t.querySelector("#sheet");e&&(e.classList.remove("show"),e.innerHTML="")}function N(e){d=null,R(e)}function X(e){d=e,R(e)}function E(){w&&(window.clearInterval(w),w=null),g&&(g.getTracks().forEach(e=>e.stop()),g=null)}function h(e,a){l=a||null;const i=t.querySelector("#toast");i&&(i.innerHTML=`<span>${r(e)}</span>${a?`<button id="undo-btn" type="button">${r(c("action.undo"))}</button>`:""}`,i.classList.add("show"),i.querySelector("#undo-btn")?.addEventListener("click",()=>{l&&x({type:"undo",id:l}),l=null,i.classList.remove("show")}),y&&window.clearTimeout(y),y=window.setTimeout(()=>{i.classList.remove("show"),l=null},5e3))}function B(e,a){const i=b().items.find(o=>o.id===e);!i||i.quantity<=0||(x({type:"consume",id:e,mode:a,qty:1}),h(c(a==="ate"?"action.ate":"action.threw"),e))}function Z(){const e=O(b()).slice().sort((a,i)=>a.expiryDate.localeCompare(i.expiryDate));return s==="all"?e:e.filter(a=>A(a)===s)}function ee(){const e=O(b());let a=0,i=0,o=0;for(const u of e){const p=A(u);p==="expired"?a++:p==="soon"?i++:o++}return{expired:a,soon:i,safe:o,total:e.length}}function te(e){const a=G(e.expiryDate,S());return a===null?"":a<0?c("days.expiredAgo",{n:Math.abs(a)}):a===0?c("days.today"):a===1?c("days.tomorrow"):c("days.left",{n:a})}function L(){const e=b(),a=ee(),i=Z();t.innerHTML=`
      <div class="page">
        <header class="top">
          <div class="brand">
            <div>
              <h1>Expiry<span>Eye</span></h1>
              <p>Track expiry dates before they surprise you.</p>
            </div>
          </div>
          <div class="top-actions">
            <div class="lang" aria-label="${r(c("lang.label"))}">
              ${["en","kn","hi"].map(o=>`<button type="button" data-lang="${o}" class="${e.lang===o?"active":""}">${o==="en"?"English":o==="kn"?"ಕನ್ನಡ":"हिन्दी"}</button>`).join("")}
            </div>
            <button class="btn primary" id="add-top" type="button">${r(c("action.add"))}</button>
          </div>
        </header>

        <nav class="main-nav">
          ${[["items","Items"],["scan","Scan"],["history","History"],["settings","Settings"]].map(([o,u])=>`<button class="nav-btn ${n===o?"active":""}" data-view="${o}" type="button">${u}</button>`).join("")}
        </nav>

        ${n==="items"?`
        <section class="hero">
          <div class="hero-card">
            <div class="eyebrow">Home food & product tracker</div>
            <h2>Know what to <em>use first.</em></h2>
            <p class="sub">Keep groceries, medicines, and household items in one clear place. See what’s expiring soon and avoid waste.</p>
            <div class="hero-actions">
              <button class="btn primary" id="add-hero" type="button">${r(c("action.add"))}</button>
              <button class="btn soft" id="go-scan" type="button">Scan / Upload label</button>
            </div>
          </div>
          <div class="summary">
            <h3>Overview</h3>
            <div class="stats">
              <div class="stat expired"><div class="num">${a.expired}</div><div class="label">${r(c("status.expired"))}</div></div>
              <div class="stat soon"><div class="num">${a.soon}</div><div class="label">${r(c("status.soon"))}</div></div>
              <div class="stat safe"><div class="num">${a.safe}</div><div class="label">${r(c("status.safe"))}</div></div>
            </div>
            <p class="muted" style="margin-top:14px;">${a.total} item${a.total===1?"":"s"} tracked. Dates are never guessed.</p>
          </div>
        </section>

        <div class="section-head">
          <div><h3>Your items</h3><p>Sorted by expiry date. Use the earliest ones first.</p></div>
          <div class="filters">
            ${["all","expired","soon","safe"].map(o=>`<button class="filter ${s===o?"active":""}" data-filter="${o}" type="button">${o==="all"?"All":r(c(`status.${o}`))}</button>`).join("")}
          </div>
        </div>

        ${i.length===0?`<div class="empty"><strong>${r(c("rack.empty"))}</strong>Add your first product to start tracking.</div>`:`
          <div class="grid">
            ${i.map(o=>{const u=A(o);return`
              <article class="card">
                <div class="card-top">
                  <div>
                    <div class="cat">${r(c("cat."+o.category)||o.category)}</div>
                    <div class="name">${r(o.name)}</div>
                  </div>
                  <span class="badge ${u}">${r(c(`status.${u}`))}</span>
                </div>
                <div class="date">${r(pe(o.expiryDate,D()))}</div>
                <div class="meta">${r(te(o))}${o.batch?` · ${r(c("field.batch"))}: ${r(o.batch)}`:""} · ${r(c("field.qty"))}: ${o.quantity}</div>
                <div class="card-actions">
                  <button class="btn" data-edit="${r(o.id)}" type="button">${r(c("action.edit"))}</button>
                  <button class="btn" data-ate="${r(o.id)}" type="button">${r(c("action.ate"))}</button>
                  <button class="btn" data-threw="${r(o.id)}" type="button">${r(c("action.threw"))}</button>
                </div>
              </article>`}).join("")}
          </div>`}
        `:""}

        ${n==="scan"?ae():""}
        ${n==="history"?ne():""}
        ${n==="settings"?se():""}
      </div>

      <div class="sheet-backdrop" id="sheet"></div>
      <div class="toast" id="toast"></div>
    `,oe(),n==="items"&&re(),n==="scan"&&ue(),n==="settings"&&de()}function ae(){return`
      <section class="panel-card">
        <div class="section-head" style="margin-top:0">
          <div><h3>Scan product</h3><p>Scan a barcode/QR or upload a photo of the expiry label. Confirm before saving.</p></div>
        </div>
        <div class="scan-grid">
          <div class="scan-box">
            <h4>Barcode / QR (camera)</h4>
            <p class="muted">Use your camera to scan a barcode or QR code.</p>
            <video id="scan-video" autoplay playsinline muted style="width:100%;min-height:220px;background:#111;border-radius:14px;display:none;"></video>
            <p id="scan-live-msg" class="muted" style="margin-top:10px;"></p>
            <div class="actions">
              <button class="btn primary" id="start-camera" type="button">Start camera</button>
              <button class="btn" id="capture-frame" type="button">Scan now</button>
              <button class="btn" id="stop-camera" type="button">Stop</button>
            </div>
            <div class="field" style="margin-top:14px;">
              <label>Or upload barcode image</label>
              <input id="barcode-image" type="file" accept="image/*" />
            </div>
          </div>
          <div class="scan-box">
            <h4>Photo of expiry label</h4>
            <p class="muted">Upload a clear photo of the printed expiry/MFG date.</p>
            <input id="expiry-photo" type="file" accept="image/*" />
            <p id="photo-scan-msg" class="muted" style="margin-top:10px;"></p>
          </div>
        </div>
        <div id="scan-result" style="margin-top:16px;"></div>
      </section>`}function ne(){const e=b().items.slice(),a=[];for(const i of e)for(const o of i.history||[])a.push({name:i.name,action:o.action,at:o.at,qty:o.qty});return a.sort((i,o)=>(o.at||"").localeCompare(i.at||"")),`
      <section class="panel-card">
        <div class="section-head" style="margin-top:0"><div><h3>History</h3><p>Recent actions on your items.</p></div></div>
        ${a.length===0?'<div class="empty"><strong>No history yet</strong>Actions like add, ate, threw, undo will appear here.</div>':`<div class="history-list">${a.slice(0,100).map(i=>`
            <div class="history-row">
              <div><strong>${r(i.name)}</strong><div class="muted">${r(i.action)}${i.qty?` · qty ${i.qty}`:""}</div></div>
              <div class="muted">${r(new Date(i.at).toLocaleString())}</div>
            </div>`).join("")}</div>`}
      </section>`}function j(){try{return JSON.parse(localStorage.getItem("expiryeye_reminders")||"{}")}catch{return{}}}function ie(e){localStorage.setItem("expiryeye_reminders",JSON.stringify(e))}function se(){const e=b(),a=j();return`
      <section class="panel-card">
        <div class="section-head" style="margin-top:0"><div><h3>Settings</h3><p>Basic preferences.</p></div></div>
        <div class="field" style="max-width:320px;">
          <label>Expiring soon (days)</label>
          <input id="soon-days" type="number" min="1" max="30" value="${e.settings.soonDays}" />
        </div>
        <div class="field" style="max-width:320px;">
          <label>Language</label>
          <select id="lang-select">
            <option value="en" ${e.lang==="en"?"selected":""}>English</option>
            <option value="kn" ${e.lang==="kn"?"selected":""}>ಕನ್ನಡ</option>
            <option value="hi" ${e.lang==="hi"?"selected":""}>हिन्दी</option>
          </select>
        </div>
        <hr style="border:none;border-top:1px solid #e6e3dc;margin:18px 0;" />
        <h4 style="margin:0 0 8px;font-size:20px;">Reminders & notifications</h4>
        <p class="muted" id="notif-status">Notification permission: ${typeof Notification<"u"?Notification.permission:"not supported"}</p>
        <div class="field" style="max-width:320px;">
          <label>Reminder time</label>
          <input id="remind-time" type="time" value="${r(a.time||"09:00")}" />
        </div>
        <div class="actions">
          <button class="btn" id="enable-notifs" type="button">Enable notifications</button>
          <button class="btn" id="check-reminders" type="button">Check expiring now</button>
          <button class="btn" id="install-app" type="button">Install app</button>
          <button class="btn" id="share-app" type="button">Share app link</button>
        </div>
        <p class="muted" style="margin-top:12px;">Data is saved in this browser (localStorage). Photo scan needs backend + GEMINI_API_KEY.</p>
      </section>`}function oe(){t.querySelectorAll("[data-lang]").forEach(e=>e.addEventListener("click",()=>x({type:"setLang",lang:e.dataset.lang}))),t.querySelectorAll("[data-view]").forEach(e=>e.addEventListener("click",()=>{E(),n=e.dataset.view||"items",L()})),t.querySelector("#add-top")?.addEventListener("click",()=>N())}function re(){t.querySelector("#add-hero")?.addEventListener("click",()=>N()),t.querySelector("#go-scan")?.addEventListener("click",()=>{n="scan",L()}),t.querySelectorAll("[data-filter]").forEach(e=>e.addEventListener("click",()=>{s=e.dataset.filter||"all",L()})),t.querySelectorAll("[data-edit]").forEach(e=>e.addEventListener("click",()=>{const a=b().items.find(i=>i.id===e.dataset.edit);a&&X(a)})),t.querySelectorAll("[data-ate]").forEach(e=>e.addEventListener("click",()=>B(e.dataset.ate,"ate"))),t.querySelectorAll("[data-threw]").forEach(e=>e.addEventListener("click",()=>B(e.dataset.threw,"threw")))}function ce(e=!0){const a=b(),o=O(a).filter(v=>{const f=Q(v.expiryDate,a.settings.soonDays,S());return f==="expired"||f==="soon"}).sort((v,f)=>v.expiryDate.localeCompare(f.expiryDate));if(o.length===0){e&&h("No expiring items right now.");return}const u=o.slice(0,3).map(v=>v.name).join(", "),p=`${o.length} item(s) need attention: ${u}${o.length>3?"...":""}`;if(e&&h(p),typeof Notification<"u"&&Notification.permission==="granted")try{new Notification("ExpiryEye reminder",{body:p,icon:"/icon.svg"})}catch{}localStorage.setItem("expiryeye_last_reminder",S())}function de(){t.querySelector("#soon-days")?.addEventListener("change",e=>{const a=Number(e.target.value);Number.isFinite(a)&&a>=1&&x({type:"setSoonDays",days:a})}),t.querySelector("#lang-select")?.addEventListener("change",e=>{x({type:"setLang",lang:e.target.value})}),t.querySelector("#remind-time")?.addEventListener("change",e=>{const a=j();a.time=e.target.value||"09:00",ie(a),h("Reminder time saved.")}),t.querySelector("#enable-notifs")?.addEventListener("click",async()=>{if(typeof Notification>"u"){h("Notifications not supported in this browser.");return}const e=await Notification.requestPermission(),a=t.querySelector("#notif-status");a&&(a.textContent="Notification permission: "+e),h(e==="granted"?"Notifications enabled.":"Notification permission not granted.")}),t.querySelector("#check-reminders")?.addEventListener("click",()=>ce(!0)),t.querySelector("#install-app")?.addEventListener("click",async()=>{const e=window.__pwaPrompt;e?(e.prompt(),await e.userChoice.catch(()=>{}),window.__pwaPrompt=null,h("Install prompt opened.")):h("Install from browser menu (Add to Home Screen / Install app).")}),t.querySelector("#share-app")?.addEventListener("click",async()=>{const e=window.location.href;try{if(navigator.share){await navigator.share({title:"ExpiryEye",text:"Track expiry dates with ExpiryEye",url:e});return}}catch{}try{await navigator.clipboard.writeText(e),h("Link copied. Send it to your friends.")}catch{prompt("Copy this link:",e)}})}async function F(e){const a=window.BarcodeDetector;if(a)try{const o=await new a({formats:["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"]}).detect(e);if(o&&o[0]?.rawValue)return{raw:o[0].rawValue,format:o[0].format||"barcode"}}catch{}return null}async function le(e){const a=window.BarcodeDetector;if(a)try{const i=await createImageBitmap(e),u=await new a({formats:["qr_code","ean_13","ean_8","code_128","code_39","upc_a","upc_e","data_matrix","itf","pdf417"]}).detect(i);if(u&&u[0]?.rawValue)return{raw:u[0].rawValue,format:u[0].format||"barcode"}}catch{}return null}function M(e,a){const i=t.querySelector("#scan-result");i&&(i.innerHTML=`
      <div class="card">
        <div class="cat">${r(a||"barcode")}</div>
        <div class="name">Code detected</div>
        <div class="meta" style="margin-top:8px;word-break:break-word;">${r(e)}</div>
        <p class="muted" style="margin-top:10px;">This code identifies the product. Add expiry date before saving.</p>
        <div class="actions">
          <button class="btn primary" id="use-code" type="button">Add this product</button>
        </div>
      </div>`,i.querySelector("#use-code")?.addEventListener("click",()=>N({name:"",batch:""})))}function ue(){const e=t.querySelector("#scan-video"),a=t.querySelector("#scan-live-msg");t.querySelector("#start-camera")?.addEventListener("click",async()=>{E();try{g=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:!1}),e&&(e.srcObject=g,e.style.display="block",await e.play()),a&&(a.textContent="Camera on. Point at barcode/QR. Click “Scan now” if auto-detect misses."),w=window.setInterval(async()=>{if(!e||!e.videoWidth)return;const i=await F(e);i&&(E(),e&&(e.style.display="none"),a&&(a.textContent="Code detected."),M(i.raw,i.format))},1e3)}catch(i){a&&(a.textContent="Camera not available. "+(i?.message||"Allow camera permission or upload an image."))}}),t.querySelector("#capture-frame")?.addEventListener("click",async()=>{if(!e||!e.videoWidth){a&&(a.textContent="Start camera first.");return}const i=await F(e);i?(E(),e.style.display="none",a&&(a.textContent="Code detected."),M(i.raw,i.format)):a&&(a.textContent="No code found in this frame. Try closer/brighter, or upload image.")}),t.querySelector("#stop-camera")?.addEventListener("click",()=>{E(),e&&(e.style.display="none",e.srcObject=null),a&&(a.textContent="Camera stopped.")}),t.querySelector("#barcode-image")?.addEventListener("change",async i=>{const o=i.target,u=o.files?.[0];if(!u)return;a&&(a.textContent="Reading barcode image...");const p=await le(u);p?(a&&(a.textContent="Code detected."),M(p.raw,p.format)):a&&(a.textContent="No barcode found in this image. Try a clearer image. (BarcodeDetector support depends on browser.)"),o.value=""}),t.querySelector("#expiry-photo")?.addEventListener("change",async i=>{const o=i.target,u=o.files?.[0];if(!u)return;const p=t.querySelector("#photo-scan-msg");p&&(p.textContent="Reading photo...");try{const f=(await Y(u,"one"))?.[0];if(f){p&&(p.textContent="Photo read. Check and save."),N({name:f.name||"",expiryDate:f.expiry||f.expiryDate||"",mfgDate:f.mfg||f.mfgDate||"",category:f.category||"other"});const $=t.querySelector("#scan-msg");$&&($.textContent=f.expiry||f.expiryDate?"Date found. Check before saving.":"No clear date found. Fill it in manually.")}else p&&(p.textContent="No date found. Try a closer, brighter photo.")}catch{p&&(p.textContent="Photo scan unavailable (backend/Gemini needed). Add manually.")}o.value=""})}function R(e){const a=d,i=t.querySelector("#sheet");i.classList.add("show");const o=["pouch","carton","bottle","jar","medicine_strip","tube","other"];i.innerHTML=`
      <div class="sheet" role="dialog" aria-modal="true">
        <h2>${r(c(a?"action.edit":"action.add"))}</h2>
        <div class="field"><label>${r(c("field.name"))}</label><input id="f-name" value="${r(a?.name??e?.name??"")}" placeholder="e.g. Milk, Paracetamol" /></div>
        <div class="row">
          <div class="field"><label>${r(c("field.category"))}</label>
            <select id="f-cat">${o.map(u=>`<option value="${u}" ${(a?.category??e?.category??"other")===u?"selected":""}>${r(c("cat."+u))}</option>`).join("")}</select>
          </div>
          <div class="field"><label>${r(c("field.qty"))}</label><input id="f-qty" type="number" min="1" value="${a?.quantity??e?.quantity??1}" /></div>
        </div>
        <div class="row">
          <div class="field"><label>${r(c("field.expiry"))}</label><input id="f-exp" type="date" value="${r(a?.expiryDate??e?.expiryDate??"")}" /></div>
          <div class="field"><label>${r(c("field.batch"))}</label><input id="f-batch" value="${r(a?.batch??e?.batch??"")}" /></div>
        </div>
        <div class="row">
          <div class="field"><label>${r(c("field.mfg"))}</label><input id="f-mfg" type="date" value="${r(a?.mfgDate??e?.mfgDate??"")}" /></div>
          <div class="field"><label>${r(c("field.shelfLife"))}</label><input id="f-life" type="number" min="0" value="${a?.shelfLifeDays??""}" placeholder="Days" /></div>
        </div>
        <div class="field"><label>Photo (expiry label)</label><input id="f-photo" type="file" accept="image/*" /></div>
        <p id="scan-msg" class="muted">${r(c("scan.confirm"))} Dates are never guessed.</p>
        <div class="actions">
          <button class="btn primary" id="f-save" type="button">${r(c("action.save"))}</button>
          ${a?`<button class="btn" id="f-delete" type="button" style="color:#B9301F;border-color:#ecd6d3;">${r(c("action.delete"))}</button>`:""}
          <button class="btn" id="f-cancel" type="button">${r(c("action.cancel"))}</button>
        </div>
      </div>`,i.onclick=u=>{u.target===i&&_()},i.querySelector("#f-cancel")?.addEventListener("click",_),i.querySelector("#f-delete")?.addEventListener("click",()=>{a&&(x({type:"delete",id:a.id}),_())}),i.querySelector("#f-photo")?.addEventListener("change",async u=>{const p=u.target,v=p.files?.[0];if(!v)return;const f=i.querySelector("#scan-msg");f&&(f.textContent="Reading photo...");try{const m=(await Y(v,"one"))?.[0];if(m){const q=i.querySelector("#f-name"),H=i.querySelector("#f-exp"),V=i.querySelector("#f-mfg"),U=i.querySelector("#f-life"),J=i.querySelector("#f-cat");q&&m.name&&(q.value=m.name),H&&(m.expiry||m.expiryDate)&&(H.value=m.expiry||m.expiryDate),V&&(m.mfg||m.mfgDate)&&(V.value=m.mfg||m.mfgDate),U&&m.months&&(U.value=String(Math.round(Number(m.months)*30))),J&&m.category&&["pouch","carton","bottle","jar","medicine_strip","tube","other"].includes(m.category)&&(J.value=m.category),f&&(f.textContent=m.expiry||m.expiryDate?"Date found. Check before saving.":"No clear date found. Fill it in manually.")}else f&&(f.textContent="No date found. Try a closer, brighter photo.")}catch{f&&(f.textContent="Photo scan unavailable (backend/Gemini needed). Add details manually.")}p.value=""}),i.querySelector("#f-save")?.addEventListener("click",()=>{const u=(t.querySelector("#f-name")?.value||"").trim(),p=t.querySelector("#f-cat")?.value||"other",v=Math.max(1,Number(t.querySelector("#f-qty")?.value||1));let f=t.querySelector("#f-exp")?.value||"";const $=(t.querySelector("#f-batch")?.value||"").trim(),m=t.querySelector("#f-mfg")?.value||"",q=Number(t.querySelector("#f-life")?.value||0);!f&&m&&q>0&&(f=fe(m,q)||""),!(!u||!f)&&(x(a?{type:"edit",item:{...a,name:u,category:p,quantity:v,expiryDate:f,batch:$,mfgDate:m||void 0,shelfLifeDays:q||void 0,updatedAt:new Date().toISOString()}}:{type:"add",item:we({name:u,category:p,quantity:v,expiryDate:f,batch:$,mfgDate:m||void 0,shelfLifeDays:q||void 0})}),_())})}he(()=>L()),L()}const z=document.getElementById("app");if(!z)throw new Error("Missing #app");De(z);"serviceWorker"in navigator&&window.addEventListener("load",()=>{navigator.serviceWorker.register("./sw.js").catch(()=>{})});window.addEventListener("beforeinstallprompt",t=>{t.preventDefault(),window.__pwaPrompt=t});setTimeout(()=>{try{const t=localStorage.getItem("expiryeye_last_reminder"),s=new Date().toISOString().slice(0,10);if(t===s)return;const n=localStorage.getItem("expiryeye_state_v1");if(!n)return;const d=JSON.parse(n),l=Number(d?.settings?.soonDays||3),g=(d?.items||[]).filter(w=>(w.quantity||0)>0).filter(w=>{const D=w.expiryDate;return D?Math.round((new Date(D+"T00:00:00").getTime()-new Date(s+"T00:00:00").getTime())/864e5)<=l:!1});g.length&&typeof Notification<"u"&&Notification.permission==="granted"&&(new Notification("ExpiryEye reminder",{body:`${g.length} item(s) need attention.`,icon:"/icon.svg"}),localStorage.setItem("expiryeye_last_reminder",s))}catch{}},2e3);
