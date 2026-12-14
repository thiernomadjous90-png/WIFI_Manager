import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/payments/webhook/route";
import { db } from "@/lib/db";
import {
  createTestOperator,
  createTestRouter,
  createTestZoneWithForfait,
  resetDatabase,
} from "./helpers";

// NOTE: CinetpayAggregator.confirmPayment appelle réellement leur API de
// vérification via fetch() — voir services/payment/cinetpay.ts. On simule
// cette réponse plutôt que de contacter le vrai CinetPay pendant les tests
// (rules.md #9 esprit : jamais de vraie clé, jamais de vrai réseau externe
// dans un test automatisé).
describe("POST /api/payments/webhook (CinetPay)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function createPendingTicket() {
    const operator = await createTestOperator();
    const { zone, forfait } = await createTestZoneWithForfait(operator.id);
    await createTestRouter(zone.id);
    return db.ticket.create({
      data: {
        zoneId: zone.id,
        forfaitId: forfait.id,
        buyerPhone: "+224600000000",
        amountGnf: forfait.priceGnf,
        paymentProvider: "orange_money",
        paymentReference: "TCK-integration-test-ref",
        status: "PENDING",
      },
    });
  }

  it("active le ticket et génère un voucher quand CinetPay confirme le paiement", async () => {
    const ticket = await createPendingTicket();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({ code: "00", data: { status: "ACCEPTED" } }),
      }),
    );

    const rawBody = `cpm_trans_id=${ticket.paymentReference}&cpm_site_id=test`;
    const request = new Request("http://localhost/api/payments/webhook", {
      method: "POST",
      body: rawBody,
    });

    const response = await POST(request);
    const body = (await response.json()) as { ok: boolean; voucherCode?: string };

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.voucherCode).toBeTruthy();

    const updated = await db.ticket.findUnique({ where: { id: ticket.id } });
    expect(updated?.status).toBe("ACTIVATED");
    expect(updated?.voucherCode).toBe(body.voucherCode);
  });

  it("retourne une erreur si la référence de paiement ne correspond à aucun ticket", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({ code: "00", data: { status: "ACCEPTED" } }),
      }),
    );

    const request = new Request("http://localhost/api/payments/webhook", {
      method: "POST",
      body: "cpm_trans_id=TCK-does-not-exist&cpm_site_id=test",
    });

    const response = await POST(request);
    expect(response.status).toBe(404);
  });
});
