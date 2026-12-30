import "./styles.css";
import { mountApp } from "./ui/app";

const root = document.getElementById("app");
if (!root) throw new Error("Missing #app");
mountApp(root);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  (window as any).__pwaPrompt = e;
});

// Daily reminder check on open
setTimeout(() => {
  try {
    const last = localStorage.getItem("expiryeye_last_reminder");
    const today = new Date().toISOString().slice(0,10);
    if (last === today) return;
    const raw = localStorage.getItem("expiryeye_state_v1");
    if (!raw) return;
    const state = JSON.parse(raw);
    const soonDays = Number(state?.settings?.soonDays || 3);
    const items = (state?.items || []).filter((it:any)=> (it.quantity||0) > 0);
    const expiring = items.filter((it:any) => {
      const d = it.expiryDate;
      if (!d) return false;
      const diff = Math.round((new Date(d+"T00:00:00").getTime() - new Date(today+"T00:00:00").getTime())/86400000);
      return diff <= soonDays;
    });
    if (expiring.length && typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("ExpiryEye reminder", { body: `${expiring.length} item(s) need attention.`, icon: "/icon.svg" });
      localStorage.setItem("expiryeye_last_reminder", today);
    }
  } catch {}
}, 2000);



