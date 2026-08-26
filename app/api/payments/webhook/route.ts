import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getPaymentAggregator } from "@/services/payment/aggregator";
import { activatePaidTicket } from "@/features/tickets/activateTicket";
import { activatePaidSubscriptionInvoice } from "@/features/subscription/activateSubscription";
import { isSubscriptionReference, isTicketReference } from "@/lib/payment-reference";

// NOTE: on lit le body brut (pas request.json()) car CinetPay poste en
// application/x-www-form-urlencoded, pas en JSON — voir CinetpayAggregator.
// La vérification d'authenticité et le rappel à l'API de vérification sont
// entièrement délégués à confirmPayment(), spécifique à chaque agrégateur.
//
// NOTE: une seule URL de webhook gère à la fois les tickets clients (vente
// WiFi) et les factures d'abonnement (exploitant → plateforme), distingués
// par le préfixe de leur référence — voir lib/payment-reference.ts.
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();

  const aggregator = getPaymentAggregator();
  const confirmation = await aggregator.confirmPayment(rawBody, request.headers);

  if (!confirmation.ok) {
    return NextResponse.json({ error: confirmation.reason }, { status: 401 });
  }

  if (confirmation.status === "pending") {
    // NOTE: certains opérateurs Mobile Money notifient d'abord un statut
    // intermédiaire (client pas encore validé sur son téléphone) — on ne
    // fait rien, l'agrégateur renverra une notification définitive ensuite.
    return NextResponse.json({ ok: true, status: "pending" });
  }

  if (isSubscriptionReference(confirmation.reference)) {
    return handleSubscriptionConfirmation(confirmation.reference, confirmation.status);
  }
  if (isTicketReference(confirmation.reference)) {
    return handleTicketConfirmation(confirmation.reference, confirmation.status);
  }

  return NextResponse.json({ error: "Référence de paiement non reconnue" }, { status: 400 });
}

async function handleTicketConfirmation(
  reference: string,
  status: "success" | "failed",
): Promise<NextResponse> {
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

async function handleSubscriptionConfirmation(
  reference: string,
  status: "success" | "failed",
): Promise<NextResponse> {
  const invoice = await db.subscriptionInvoice.findUnique({ where: { paymentReference: reference } });
  if (!invoice) {
    return NextResponse.json({ error: "Facture d'abonnement introuvable" }, { status: 404 });
  }

  if (status === "failed") {
    await db.subscriptionInvoice.update({ where: { id: invoice.id }, data: { status: "FAILED" } });
    return NextResponse.json({ ok: true });
  }

  await db.subscriptionInvoice.update({
    where: { id: invoice.id },
    data: { status: "PAID", paidAt: new Date() },
  });

  const activation = await activatePaidSubscriptionInvoice(invoice.id);
  if (!activation.ok) {
    return NextResponse.json({ ok: true, activationWarning: activation.reason });
  }

  return NextResponse.json({ ok: true });
}
