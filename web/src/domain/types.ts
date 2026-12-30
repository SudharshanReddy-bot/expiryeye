export type Category =
  | "pouch"
  | "carton"
  | "bottle"
  | "jar"
  | "medicine_strip"
  | "tube"
  | "other";

export type Status = "expired" | "soon" | "safe";

export interface Item {
  id: string;
  name: string;
  category: Category;
  expiryDate: string; // YYYY-MM-DD
  mfgDate?: string; // YYYY-MM-DD
  shelfLifeDays?: number;
  batch?: string;
  quantity: number;
  unitLabel?: string; // e.g. "packets"
  createdAt: string;
  updatedAt: string;
  history: HistoryEntry[];
}

export interface HistoryEntry {
  id: string;
  at: string;
  action: "added" | "edited" | "ate" | "threw" | "undo" | "restored";
  qty?: number;
  note?: string;
}

export interface AppState {
  items: Item[];
  lang: "en" | "kn" | "hi";
  settings: {
    soonDays: number;
  };
}

export type Action =
  | { type: "add"; item: Item }
  | { type: "edit"; item: Item }
  | { type: "delete"; id: string }
  | { type: "consume"; id: string; mode: "ate" | "threw"; qty: number }
  | { type: "undo"; id: string }
  | { type: "setLang"; lang: AppState["lang"] }
  | { type: "setSoonDays"; days: number }
  | { type: "hydrate"; state: AppState };
