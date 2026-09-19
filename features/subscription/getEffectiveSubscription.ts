import { db } from "@/lib/db";
import { computeEffectiveStatus } from "@/lib/subscription-plans";
import type { Subscription } from "@prisma/client";

/**
 * Relit l'abonnement d'un exploitant et corrige son statut en base s'il est
 * expiré depuis la dernière fois qu'on l'a regardé — sans tâche planifiée
 * (cron), ce projet n'en a pas. Le calcul se fait "à la demande", au moment
 * où quelqu'un consulte réellement cet abonnement (voir
 * app/dashboard/subscription/page.tsx). Suffisant tant que le volume
 * d'exploitants reste faible ; à remplacer par une vraie tâche planifiée
 * si la plateforme grossit et que des abonnements ne sont plus jamais
 * consultés individuellement.
 */
export async function getEffectiveSubscription(operatorId: string): Promise<Subscription | null> {
  const subscription = await db.subscription.findUnique({ where: { operatorId } });
  if (!subscription) return null;

  const effectiveStatus = computeEffectiveStatus(
    subscription.status,
    subscription.currentPeriodEnd,
    new Date(),
  );

  if (effectiveStatus === subscription.status) {
    return subscription;
  }

  return db.subscription.update({
    where: { operatorId },
    data: { status: effectiveStatus },
  });
}
