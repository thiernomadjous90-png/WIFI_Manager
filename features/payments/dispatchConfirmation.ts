import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activatePaidTicket } from "@/features/tickets/activateTicket";
import { activatePaidSubscriptionInvoice } from "@/features/subscription/activateSubscription";
import { isSubscriptionReference, isTicketReference } from "@/lib/payment-reference";
import type { ConfirmPaymentResult } from "@/services/payment/aggregator";

// NOTE: logique de routage partagée entre TOUS les webhooks de paiement
// (CinetPay, Orange Money direct, et tout futur agrégateur) — chacun ne
// s'occupe que de vérifier et normaliser sa propre notification, puis
// délègue ici le "quoi faire" une fois le statut définitif connu. Évite de
// dupliquer cette logique métier dans chaque route de webhook.
export async function dispatchPaymentConfirmation(
  confirmation: ConfirmPaymentResult,
): Promise<NextResponse> {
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
