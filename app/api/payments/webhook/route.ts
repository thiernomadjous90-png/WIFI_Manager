import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getPaymentAggregator } from "@/services/payment/aggregator";
import { activatePaidTicket } from "@/features/tickets/activateTicket";
import { paymentWebhookSchema } from "@/types/schemas";

// NOTE: on lit le body brut (pas request.json() directement) car la
// vérification de signature doit porter sur la chaîne exacte envoyée par
// l'agrégateur, avant tout parsing JSON — rules.md #9.
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();
  const signature = request.headers.get("x-webhook-signature") ?? "";

  const aggregator = getPaymentAggregator();
  if (!aggregator.verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
  }

  const parsed = paymentWebhookSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { reference, status } = parsed.data;
  const ticket = await db.ticket.findUnique({ where: { paymentReference: reference } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket introuvable" }, { status: 404 });
  }

  if (status === "failed") {
    await db.ticket.update({ where: { id: ticket.id }, data: { status: "FAILED" } });
    return NextResponse.json({ ok: true });
  }

  await db.ticket.update({ where: { id: ticket.id }, data: { status: "PAID", paidAt: new Date() } });

  const activation = await activatePaidTicket(ticket.id);
  if (!activation.ok) {
    // NOTE: on répond 200 quand même — le paiement est bien enregistré côté
    // plateforme, seule l'activation MikroTik a échoué. Ne jamais faire
    // rejouer le webhook de paiement pour un problème d'activation.
    return NextResponse.json({ ok: true, activationWarning: activation.reason });
  }

  return NextResponse.json({ ok: true, voucherCode: activation.voucherCode });
}
