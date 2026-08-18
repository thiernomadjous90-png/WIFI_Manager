import { describe, expect, it } from "vitest";
import {
  computeTicketAmount,
  formatDuration,
  formatGnf,
  generateVoucherCode,
} from "@/lib/pricing";

describe("formatGnf", () => {
  it("formate un montant avec séparateur de milliers et suffixe GNF", () => {
    expect(formatGnf(5000)).toBe("5 000 GNF");
    expect(formatGnf(500)).toBe("500 GNF");
  });
});

describe("formatDuration", () => {
  it("affiche uniquement les minutes en dessous d'une heure", () => {
    expect(formatDuration(45)).toBe("45min");
  });

  it("affiche les heures rondes sans minutes", () => {
    expect(formatDuration(120)).toBe("2h");
  });

  it("affiche heures et minutes combinées", () => {
    expect(formatDuration(150)).toBe("2h30");
  });
});

describe("computeTicketAmount", () => {
  it("retourne le prix du forfait tel quel pour le MVP", () => {
    expect(computeTicketAmount({ priceGnf: 5000, durationMinutes: 60 })).toBe(5000);
  });
});

describe("generateVoucherCode", () => {
  it("génère un code au format XXXX-XXXX", () => {
    const code = generateVoucherCode(() => 0.5);
    expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  it("est déterministe pour une fonction aléatoire donnée (testabilité)", () => {
    const codeA = generateVoucherCode(() => 0);
    const codeB = generateVoucherCode(() => 0);
    expect(codeA).toBe(codeB);
  });

  it("varie selon la source aléatoire injectée", () => {
    const codeA = generateVoucherCode(() => 0);
    const codeB = generateVoucherCode(() => 0.9);
    expect(codeA).not.toBe(codeB);
  });
});
