import type { Item, Status } from "./types";

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISO(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
  return d;
}

export function daysLeft(expiryDate: string, from = todayISO()): number | null {
  const a = parseISO(from);
  const b = parseISO(expiryDate);
  if (!a || !b) return null;
  const ms = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / ms);
}

export function statusFor(expiryDate: string, soonDays: number, from = todayISO()): Status {
  const left = daysLeft(expiryDate, from);
  if (left === null) return "safe";
  if (left < 0) return "expired";
  if (left <= soonDays) return "soon";
  return "safe";
}

export function expiryFromMfg(mfgDate: string, shelfLifeDays: number): string | null {
  const d = parseISO(mfgDate);
  if (!d || !Number.isFinite(shelfLifeDays)) return null;
  d.setDate(d.getDate() + Math.max(0, Math.round(shelfLifeDays)));
  return todayISO(d);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function formatDate(iso: string, lang: "en" | "kn" | "hi"): string {
  const d = parseISO(iso);
  if (!d) return iso || "";
  const locale = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

export function sortByExpiry(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.expiryDate || "9999-99-99").localeCompare(b.expiryDate || "9999-99-99"));
}

export function daysLabel(days: number | null, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (days === null) return "";
  if (days < 0) return t("days.expiredAgo", { n: Math.abs(days) });
  if (days === 0) return t("days.today");
  if (days === 1) return t("days.tomorrow");
  return t("days.left", { n: days });
}
