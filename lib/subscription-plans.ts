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

/**
 * Détermine le statut RÉEL d'un abonnement à l'instant "now", en tenant
 * compte de l'expiration — sans dépendre d'une tâche planifiée (cron) qui
 * n'existe pas dans ce projet. Un abonnement "ACTIVE" ou "TRIALING" dont la
 * période est dépassée devient effectivement "PAST_DUE", même si la valeur
 * stockée en base n'a pas encore été mise à jour.
 * NOTE: "CANCELED" reste "CANCELED" quoi qu'il arrive — une annulation
 * explicite ne doit jamais être "réactivée" silencieusement par ce calcul.
 */
export function computeEffectiveStatus(storedStatus: string, currentPeriodEnd: Date, now: Date): string {
  if (storedStatus === "CANCELED") return "CANCELED";
  return isSubscriptionExpired(currentPeriodEnd, now) ? "PAST_DUE" : storedStatus;
}
