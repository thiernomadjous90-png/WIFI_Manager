import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/tickets/purchase/route";
import { db } from "@/lib/db";
import { createTestOperator, createTestZoneWithForfait, resetDatabase } from "./helpers";

// NOTE: route publique (portail captif, pas d'authentification) — pas
// besoin de mocker la session ici, contrairement aux autres tests
// d'intégration de ce dossier.
describe("POST /api/tickets/purchase", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("crée un ticket PENDING et retourne une URL de paiement pour un forfait actif valide", async () => {
    const operator = await createTestOperator();
    const { zone, forfait } = await createTestZoneWithForfait(operator.id);

    const request = new Request("http://localhost/api/tickets/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId: zone.id,
        forfaitId: forfait.id,
        buyerPhone: "+224600000000",
        paymentProvider: "orange_money",
      }),
    });

    const response = await POST(request);
    const body = (await response.json()) as { ticketId: string; checkoutUrl: string };

    expect(response.status).toBe(200);
    expect(body.checkoutUrl).toContain("/portal/mock-checkout");

    const ticket = await db.ticket.findUnique({ where: { id: body.ticketId } });
    expect(ticket?.status).toBe("PENDING");
    expect(ticket?.amountGnf).toBe(forfait.priceGnf);
  });

  it("refuse un achat sur un forfait inexistant ou désactivé", async () => {
    const operator = await createTestOperator();
    const { zone, forfait } = await createTestZoneWithForfait(operator.id);
    await db.forfait.update({ where: { id: forfait.id }, data: { isActive: false } });

    const request = new Request("http://localhost/api/tickets/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId: zone.id,
        forfaitId: forfait.id,
        buyerPhone: "+224600000000",
        paymentProvider: "orange_money",
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(404);

    const ticketsCreated = await db.ticket.count();
    expect(ticketsCreated).toBe(0);
  });
});
