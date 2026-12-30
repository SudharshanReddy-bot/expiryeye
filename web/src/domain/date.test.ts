import { describe, it, expect } from "vitest";
import { daysLeft, statusFor, expiryFromMfg, todayISO } from "./date";

describe("date rules", () => {
  it("computes days left", () => {
    expect(daysLeft("2026-03-10", "2026-03-07")).toBe(3);
    expect(daysLeft("2026-03-07", "2026-03-07")).toBe(0);
    expect(daysLeft("2026-03-05", "2026-03-07")).toBe(-2);
  });

  it("computes status", () => {
    expect(statusFor("2026-03-05", 3, "2026-03-07")).toBe("expired");
    expect(statusFor("2026-03-09", 3, "2026-03-07")).toBe("soon");
    expect(statusFor("2026-03-10", 3, "2026-03-07")).toBe("soon");
    expect(statusFor("2026-03-11", 3, "2026-03-07")).toBe("safe");
  });

  it("computes expiry from mfg + shelf life", () => {
    expect(expiryFromMfg("2026-03-01", 10)).toBe("2026-03-11");
  });

  it("todayISO format", () => {
    expect(todayISO(new Date(2026, 2, 7))).toBe("2026-03-07");
  });
});
