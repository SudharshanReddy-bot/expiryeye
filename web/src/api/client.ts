import type { Item } from "../domain/types";

const envBase = ((import.meta as any).env?.VITE_API_BASE) || "";
const isLocalDev = typeof window !== "undefined" && (window.location.port === "5173");
const savedBase = typeof window !== "undefined" ? (localStorage.getItem("expiryeye_api_base") || "").trim().replace(/\/$/, "") : "";
const BASE = savedBase || envBase || (isLocalDev ? "http://127.0.0.1:8000" : "");

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function listItems(): Promise<Item[]> {
  const data = await req<{ items: Item[] }>("/api/items");
  return data.items || [];
}

export async function addItem(item: Partial<Item>): Promise<Item> {
  const data = await req<{ item: Item }>("/api/items", { method: "POST", body: JSON.stringify(item) });
  return data.item;
}

export async function updateItem(id: string, item: Partial<Item>): Promise<Item> {
  const data = await req<{ item: Item }>(`/api/items/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(item) });
  return data.item;
}

export async function deleteItem(id: string): Promise<void> {
  await req(`/api/items/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function consumeItem(id: string, mode: "ate" | "threw", qty = 1): Promise<Item> {
  const data = await req<{ item: Item }>(`/api/items/${encodeURIComponent(id)}/consume`, {
    method: "POST",
    body: JSON.stringify({ mode, qty }),
  });
  return data.item;
}

export async function scanPhoto(file: File, mode: "one" | "many" = "many") {
  const fd = new FormData();
  fd.append("photo", file);
  fd.append("mode", mode);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(BASE + "/api/scan/photo", { method: "POST", body: fd, credentials: "include", signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any)?.detail || "Scan failed");
    return (data as any).items as any[];
  } finally {
    clearTimeout(timer);
  }
}
