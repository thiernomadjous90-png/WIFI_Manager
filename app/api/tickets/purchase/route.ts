import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { getPaymentAggregator } from "@/services/payment/aggregator";
import { computeTicketAmount } from "@/lib/pricing";
import { makeTicketReference } from "@/lib/payment-reference";
import { purchaseTicketSchema } from "@/types/schemas";

// NOTE: route publique et non authentifiée par design — c'est le point
// d'entrée du client final sur le portail captif (pas de compte requis).
export async function POST(request: Request): Promise<NextResponse> {
  const body: unknown = await request.json();
  const parsed = purchaseTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const forfait = await db.forfait.findFirst({
    where: { id: parsed.data.forfaitId, zoneId: parsed.data.zoneId, isActive: true },
  });
  if (!forfait) {
    return NextResponse.json({ error: "Forfait introuvable ou inactif" }, { status: 404 });
  }

  const amountGnf = computeTicketAmount(forfait);
  const reference = makeTicketReference(crypto.randomUUID());

  const ticket = await db.ticket.create({
    data: {
      zoneId: parsed.data.zoneId,
      forfaitId: parsed.data.forfaitId,
      buyerPhone: parsed.data.buyerPhone,
      amountGnf,
      paymentProvider: parsed.data.paymentProvider,
      paymentReference: reference,
      status: "PENDING",
    },
  });

  const aggregator = getPaymentAggregator(parsed.data.paymentProvider);
  const result = await aggregator.initiatePayment({
    reference,
    amountGnf,
    buyerPhone: parsed.data.buyerPhone,
    provider: parsed.data.paymentProvider,
  });

  if (!result.ok) {
    await db.ticket.update({ where: { id: ticket.id }, data: { status: "FAILED" } });
    return NextResponse.json({ error: result.reason }, { status: 502 });
  }

  if (result.providerPaymentToken) {
    await db.ticket.update({
      where: { id: ticket.id },
      data: { providerPaymentToken: result.providerPaymentToken },
    });
  }

  return NextResponse.json({ ticketId: ticket.id, checkoutUrl: result.checkoutUrl });
}
