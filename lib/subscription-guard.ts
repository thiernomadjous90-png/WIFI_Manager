import { redirect } from "next/navigation";
import { getEffectiveSubscription } from "@/features/subscription/getEffectiveSubscription";

// NOTE: décision produit explicite (demandée et validée par l'utilisateur,
// pas devinée — rules.md #8) : un abonnement expiré ou annulé bloque
// COMPLÈTEMENT l'accès au dashboard de gestion (zones, routeurs, forfaits),
// pas seulement les actions de croissance. En revanche, le portail captif
// public (achat de ticket par un client final) n'est PAS concerné par cette
// règle — un client qui paie sur un routeur déjà configuré doit pouvoir se
// connecter même si l'exploitant est en retard de paiement envers la
// plateforme ; ce sont deux relations financières distinctes.
const BLOCKING_STATUSES = new Set(["PAST_DUE", "CANCELED"]);

export async function isSubscriptionBlocked(operatorId: string): Promise<boolean> {
  const subscription = await getEffectiveSubscription(operatorId);
  return !subscription || BLOCKING_STATUSES.has(subscription.status);
}

/**
 * À appeler en tête de chaque page de gestion du dashboard (zones,
 * routeurs, forfaits) — jamais sur /dashboard/subscription elle-même, qui
 * doit rester accessible pour que l'exploitant puisse payer et se
 * débloquer.
 */
export async function requireActiveSubscription(operatorId: string): Promise<void> {
  if (await isSubscriptionBlocked(operatorId)) {
    redirect("/dashboard/subscription?blocked=1");
  }
}
