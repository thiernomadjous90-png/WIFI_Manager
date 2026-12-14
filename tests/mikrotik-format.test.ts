import { describe, expect, it } from "vitest";
import {
  describeRouterosError,
  formatRouterosDuration,
  isSafeRouterosIdentifier,
  megabytesToBytes,
} from "@/lib/mikrotik-format";

describe("formatRouterosDuration", () => {
  it("formate moins d'une heure en HH:MM:SS", () => {
    expect(formatRouterosDuration(45)).toBe("00:45:00");
  });

  it("formate une durée en heures et minutes", () => {
    expect(formatRouterosDuration(90)).toBe("01:30:00");
  });

  it("ajoute le préfixe jour(s) au-delà de 24h", () => {
    expect(formatRouterosDuration(1440)).toBe("1d00:00:00");
    expect(formatRouterosDuration(1500)).toBe("1d01:00:00");
  });

  it("gère plusieurs jours (ex: forfait 7 jours = 10080 minutes)", () => {
    expect(formatRouterosDuration(10_080)).toBe("7d00:00:00");
  });

  it("ne descend jamais sous zéro pour une entrée négative", () => {
    expect(formatRouterosDuration(-10)).toBe("00:00:00");
  });
});

describe("megabytesToBytes", () => {
  it("convertit correctement en octets", () => {
    expect(megabytesToBytes(1)).toBe(1_048_576);
    expect(megabytesToBytes(500)).toBe(524_288_000);
  });

  it("ne descend jamais sous zéro", () => {
    expect(megabytesToBytes(-5)).toBe(0);
  });
});

describe("isSafeRouterosIdentifier", () => {
  it("accepte les codes voucher générés par lib/pricing.ts", () => {
    expect(isSafeRouterosIdentifier("K7X9-QW3R")).toBe(true);
  });

  it("rejette les caractères dangereux pour l'API RouterOS", () => {
    expect(isSafeRouterosIdentifier('test"; /system/reboot')).toBe(false);
    expect(isSafeRouterosIdentifier("has space")).toBe(false);
    expect(isSafeRouterosIdentifier("")).toBe(false);
  });
});

describe("describeRouterosError", () => {
  it("garde le message d'erreur quand il existe", () => {
    expect(describeRouterosError(new Error("invalid user name or password"))).toBe(
      "invalid user name or password",
    );
  });

  it("se rabat sur le code système quand le message est vide", () => {
    const error = Object.assign(new Error(""), { code: "ECONNREFUSED" });
    expect(describeRouterosError(error)).toBe("Connexion au routeur impossible (ECONNREFUSED)");
  });

  it("donne un message générique sinon", () => {
    expect(describeRouterosError(new Error(""))).toBe("Erreur de connexion au routeur MikroTik");
    expect(describeRouterosError("boom")).toBe("Erreur de connexion au routeur MikroTik");
  });
});
