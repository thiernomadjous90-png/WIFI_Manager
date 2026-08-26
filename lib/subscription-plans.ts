// NOTE: prix indicatifs — voir PRD.md §5, "les seuils précis seront ajustés
// après les premiers retours terrain". Modifier ici uniquement ; toute la
// facturation en dépend, aucun montant n'est codé en dur ailleurs.
export const SUBSCRIPTION_PLANS = {
  STARTER: { label: "Starter", priceGnf: 50_000, maxRouters: 1 },
  PRO: { label: "Pro", priceGnf: 150_000, maxRouters: 5 },
  BUSINESS: { label: "Business", priceGnf: 400_000, maxRouters: null },
} as const;

export type SubscriptionPlanId = keyof typeof SUBSCRIPTION_PLANS;

export function isValidPlanId(value: string): value is SubscriptionPlanId {
  return value in SUBSCRIPTION_PLANS;
}

export function getPlanPriceGnf(plan: SubscriptionPlanId): number {
  return SUBSCRIPTION_PLANS[plan].priceGnf;
}

const SUBSCRIPTION_PERIOD_DAYS = 30;

/**
 * Calcule la nouvelle date de fin de période après un paiement réussi.
 * NOTE: fonction pure prenant "now" en paramètre plutôt que d'appeler
 * `new Date()` en interne — la rend testable de façon déterministe.
 */
export function computeNextPeriodEnd(now: Date): Date {
  return new Date(now.getTime() + SUBSCRIPTION_PERIOD_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Détermine si un abonnement est considéré expiré à un instant donné.
 * NOTE: fonction pure séparée de la lecture de la base — utilisée à la fois
 * pour l'affichage (bannière dashboard) et, plus tard, pour d'éventuelles
 * restrictions d'accès.
 */
export function isSubscriptionExpired(currentPeriodEnd: Date, now: Date): boolean {
  return now.getTime() > currentPeriodEnd.getTime();
}
