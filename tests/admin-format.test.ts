import { describe, expect, it } from "vitest";
import {
  formatSubscriptionStatusLabel,
  getSubscriptionStatusTone,
  isSubscriptionAtRisk,
} from "@/lib/admin-format";

describe("formatSubscriptionStatusLabel", () => {
  it("traduit les statuts connus en français", () => {
    expect(formatSubscriptionStatusLabel("ACTIVE")).toBe("Actif");
    expect(formatSubscriptionStatusLabel("PAST_DUE")).toBe("Paiement en retard");
  });

  it("retourne le statut brut si inconnu", () => {
    expect(formatSubscriptionStatusLabel("MYSTERY")).toBe("MYSTERY");
  });
});

describe("getSubscriptionStatusTone", () => {
  it("associe une couleur cohérente à chaque statut", () => {
    expect(getSubscriptionStatusTone("ACTIVE")).toBe("green");
    expect(getSubscriptionStatusTone("PAST_DUE")).toBe("red");
    expect(getSubscriptionStatusTone("TRIALING")).toBe("amber");
  });

  it("retourne 'slate' pour un statut inconnu", () => {
    expect(getSubscriptionStatusTone("MYSTERY")).toBe("slate");
  });
});

describe("isSubscriptionAtRisk", () => {
  it("signale uniquement les paiements en retard", () => {
    expect(isSubscriptionAtRisk("PAST_DUE")).toBe(true);
    expect(isSubscriptionAtRisk("ACTIVE")).toBe(false);
    expect(isSubscriptionAtRisk("TRIALING")).toBe(false);
  });
});
