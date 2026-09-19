import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { createTestOperator, resetDatabase } from "./helpers";

// NOTE: getSession() dépend de next/headers (cookies), qui n'a de sens que
// dans une vraie requête Next.js — on le mocke pour simuler un exploitant
// connecté, tout en gardant une vraie base de données pour le reste
// (rules.md #5, test d'intégration = vraie logique métier + vraies
// requêtes DB, seule la couche session est simulée).
vi.mock("@/lib/session", () => ({
  getSession: vi.fn(),
}));

describe("POST /api/zones", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
  });

  it("crée une zone pour un exploitant avec un abonnement actif", async () => {
    const { getSession } = await import("@/lib/session");
    const { POST } = await import("@/app/api/zones/route");

    const operator = await createTestOperator({ subscriptionStatus: "ACTIVE" });
    vi.mocked(getSession).mockResolvedValue({ operatorId: operator.id, email: operator.email });

    const request = new Request("http://localhost/api/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Cybercafé Test" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);

    const zonesCreated = await db.zone.count({ where: { operatorId: operator.id } });
    expect(zonesCreated).toBe(1);
  });

  it("refuse la création si l'abonnement est expiré (PAST_DUE)", async () => {
    const { getSession } = await import("@/lib/session");
    const { POST } = await import("@/app/api/zones/route");

    const operator = await createTestOperator({
      subscriptionStatus: "ACTIVE",
      currentPeriodEnd: new Date(Date.now() - 24 * 60 * 60 * 1000), // NOTE: hier — expiré.
    });
    vi.mocked(getSession).mockResolvedValue({ operatorId: operator.id, email: operator.email });

    const request = new Request("http://localhost/api/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Cybercafé Test" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(402);

    const zonesCreated = await db.zone.count({ where: { operatorId: operator.id } });
    expect(zonesCreated).toBe(0);
  });
});
