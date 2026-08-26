import { describe, expect, it } from "vitest";
import {
  computeNextPeriodEnd,
  getPlanPriceGnf,
  isSubscriptionExpired,
  isValidPlanId,
} from "@/lib/subscription-plans";

describe("isValidPlanId", () => {
  it("accepte les identifiants de palier connus", () => {
    expect(isValidPlanId("STARTER")).toBe(true);
    expect(isValidPlanId("PRO")).toBe(true);
    expect(isValidPlanId("BUSINESS")).toBe(true);
  });

  it("rejette un identifiant inconnu", () => {
    expect(isValidPlanId("GOLD")).toBe(false);
    expect(isValidPlanId("")).toBe(false);
  });
});

describe("getPlanPriceGnf", () => {
  it("retourne le prix mensuel correct pour chaque palier", () => {
    expect(getPlanPriceGnf("STARTER")).toBe(50_000);
    expect(getPlanPriceGnf("PRO")).toBe(150_000);
    expect(getPlanPriceGnf("BUSINESS")).toBe(400_000);
  });
});

describe("computeNextPeriodEnd", () => {
  it("ajoute 30 jours à la date fournie", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const next = computeNextPeriodEnd(now);
    expect(next.toISOString()).toBe("2026-01-31T00:00:00.000Z");
  });
});

describe("isSubscriptionExpired", () => {
  it("retourne true si la période de fin est dans le passé", () => {
    const periodEnd = new Date("2026-01-01T00:00:00.000Z");
    const now = new Date("2026-01-02T00:00:00.000Z");
    expect(isSubscriptionExpired(periodEnd, now)).toBe(true);
  });

  it("retourne false si la période de fin est dans le futur", () => {
    const periodEnd = new Date("2026-02-01T00:00:00.000Z");
    const now = new Date("2026-01-02T00:00:00.000Z");
    expect(isSubscriptionExpired(periodEnd, now)).toBe(false);
  });
});
