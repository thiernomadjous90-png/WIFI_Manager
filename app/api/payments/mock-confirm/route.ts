import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activatePaidTicket } from "@/features/tickets/activateTicket";

// NOTE: route de DÉVELOPPEMENT UNIQUEMENT — elle simule le callback que
// l'agrégateur de paiement réel enverrait via /api/payments/webhook.
// Elle ne vérifie aucune signature et ne doit jamais être déployée en
// production (rules.md #8 — ne pas construire hors scope MVP sans le
// signaler ; ceci est explicitement un outil de test, pas une fonctionnalité
// produit). À retirer avant le premier vrai déploiement production.
export async function POST(request: Request): Promise<NextResponse> {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Route désactivée en production" }, { status: 403 });
  }

  const body: unknown = await request.json();
  const reference =
    typeof body === "object" && body !== null && "reference" in body
      ? String((body as { reference: unknown }).reference)
      : "";

  const ticket = await db.ticket.findUnique({ where: { paymentReference: reference } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket introuvable" }, { status: 404 });
  }

  await db.ticket.update({ where: { id: ticket.id }, data: { status: "PAID", paidAt: new Date() } });
  const activation = await activatePaidTicket(ticket.id);

  if (!activation.ok) {
    return NextResponse.json({ ok: true, activationWarning: activation.reason });
  }
  return NextResponse.json({ ok: true, voucherCode: activation.voucherCode });
}
