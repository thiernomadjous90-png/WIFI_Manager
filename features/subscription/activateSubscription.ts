import { db } from "@/lib/db";
import { computeNextPeriodEnd } from "@/lib/subscription-plans";

export type ActivateSubscriptionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

/**
 * Active une facture d'abonnement déjà marquée payée : prolonge la période
 * de l'abonnement de l'exploitant et passe son statut à ACTIVE.
 * NOTE: contrairement à l'activation d'un ticket (features/tickets), il n'y
 * a pas d'appel réseau externe ici (pas de MikroTik à contacter) — c'est une
 * simple mise à jour de base de données, donc pas besoin de logique de retry.
 */
export async function activatePaidSubscriptionInvoice(
  invoiceId: string,
): Promise<ActivateSubscriptionResult> {
  const invoice = await db.subscriptionInvoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) {
    return { ok: false, reason: "Facture introuvable" };
  }
  if (invoice.status !== "PAID") {
    return { ok: false, reason: `Statut inattendu: ${invoice.status}` };
  }

  const subscription = await db.subscription.findUnique({
    where: { operatorId: invoice.operatorId },
  });

  // NOTE: on part de la date de fin de période actuelle si elle est encore
  // dans le futur (renouvellement anticipé qui prolonge plutôt que de
  // repartir de zéro), sinon de maintenant (abonnement déjà expiré).
  const now = new Date();
  const base =
    subscription && subscription.currentPeriodEnd.getTime() > now.getTime()
      ? subscription.currentPeriodEnd
      : now;
  const nextPeriodEnd = computeNextPeriodEnd(base);

  await db.subscription.upsert({
    where: { operatorId: invoice.operatorId },
    update: { plan: invoice.plan, status: "ACTIVE", currentPeriodEnd: nextPeriodEnd },
    create: {
      operatorId: invoice.operatorId,
      plan: invoice.plan,
      status: "ACTIVE",
      currentPeriodEnd: nextPeriodEnd,
    },
  });

  return { ok: true };
}
