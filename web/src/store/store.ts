import type { AppState, Action, Item } from "../domain/types";
import { todayISO } from "../domain/date";

const KEY = "expiryeye_state_v1";

const defaultState: AppState = {
  items: [],
  lang: "en",
  settings: { soonDays: 3 },
};

type Listener = (s: AppState) => void;
let state: AppState = load();
const listeners = new Set<Listener>();

function uid(): string {
  return "i_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return structuredClone(defaultState);
    return {
      items: parsed.items,
      lang: ["en", "kn", "hi"].includes(parsed.lang) ? parsed.lang : "en",
      settings: { soonDays: Number(parsed.settings?.soonDays) > 0 ? Number(parsed.settings.soonDays) : 3 },
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function emit() {
  for (const l of listeners) l(state);
}

export function getState(): AppState {
  return state;
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function dispatch(action: Action) {
  state = reduce(state, action);
  persist();
  emit();
}

function reduce(s: AppState, a: Action): AppState {
  switch (a.type) {
    case "hydrate":
      return a.state;
    case "setLang":
      return { ...s, lang: a.lang };
    case "setSoonDays":
      return { ...s, settings: { ...s.settings, soonDays: Math.max(1, Math.min(365, Math.round(a.days))) } };
    case "add":
      return { ...s, items: [...s.items, a.item] };
    case "edit":
      return { ...s, items: s.items.map((it) => (it.id === a.item.id ? a.item : it)) };
    case "delete":
      return { ...s, items: s.items.filter((it) => it.id !== a.id) };
    case "consume": {
      return {
        ...s,
        items: s.items.flatMap((it) => {
          if (it.id !== a.id) return [it];
          const qty = Math.max(1, Math.round(a.qty));
          const remaining = it.quantity - qty;
          const entry: Item["history"][number] = { id: uid(), at: new Date().toISOString(), action: a.mode, qty };
          if (remaining > 0) {
            return [{ ...it, quantity: remaining, updatedAt: new Date().toISOString(), history: [...it.history, entry] }];
          }
          // Keep a zero-qty tombstone so Undo can restore.
          return [{ ...it, quantity: 0, updatedAt: new Date().toISOString(), history: [...it.history, entry] }];
        }),
      };
    }
    case "undo": {
      return {
        ...s,
        items: s.items.map((it) => {
          if (it.id !== a.id) return it;
          const last = it.history[it.history.length - 1];
          if (!last || (last.action !== "ate" && last.action !== "threw")) return it;
          const restoredQty = it.quantity + (last.qty || 1);
          const undoEntry: Item["history"][number] = { id: uid(), at: new Date().toISOString(), action: "undo", qty: last.qty };
          return { ...it, quantity: restoredQty, updatedAt: new Date().toISOString(), history: [...it.history.slice(0, -1), undoEntry] };
        }).filter((it) => it.quantity > 0 || it.history.length > 0),
      };
    }
    default:
      return s;
  }
}

export function newItem(partial: Partial<Item>): Item {
  const now = new Date().toISOString();
  return {
    id: uid(),
    name: partial.name?.trim() || "Item",
    category: partial.category || "other",
    expiryDate: partial.expiryDate || todayISO(),
    mfgDate: partial.mfgDate,
    shelfLifeDays: partial.shelfLifeDays,
    batch: partial.batch,
    quantity: Math.max(1, Math.round(partial.quantity || 1)),
    unitLabel: partial.unitLabel,
    createdAt: now,
    updatedAt: now,
    history: [{ id: uid(), at: now, action: "added" }],
  };
}

export function visibleItems(s: AppState): Item[] {
  return s.items.filter((it) => it.quantity > 0);
}
