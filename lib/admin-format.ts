// NOTE: fonctions pures (rules.md #2) — utilisées par le dashboard admin
// pour afficher des statuts lisibles sans dupliquer la logique de mapping
// dans chaque composant qui en a besoin.

export type StatusTone = "green" | "amber" | "red" | "slate";

const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  TRIALING: "Essai gratuit",
  ACTIVE: "Actif",
  PAST_DUE: "Paiement en retard",
  CANCELED: "Annulé",
};

const SUBSCRIPTION_STATUS_TONES: Record<string, StatusTone> = {
  TRIALING: "amber",
  ACTIVE: "green",
  PAST_DUE: "red",
  CANCELED: "slate",
};

export function formatSubscriptionStatusLabel(status: string): string {
  return SUBSCRIPTION_STATUS_LABELS[status] ?? status;
}

export function getSubscriptionStatusTone(status: string): StatusTone {
  return SUBSCRIPTION_STATUS_TONES[status] ?? "slate";
}

/**
 * Détermine si un abonnement doit être considéré à risque pour un
 * administrateur (à surveiller) — utilisé pour trier/mettre en avant les
 * comptes qui ont besoin d'attention en priorité.
 */
export function isSubscriptionAtRisk(status: string): boolean {
  return status === "PAST_DUE";
}
