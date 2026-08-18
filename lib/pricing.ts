// NOTE: fonctions pures uniquement (rules.md #2) — aucune I/O ici,
// donc entièrement testables sans mock. Les effets de bord (DB, réseau)
// restent dans /services et /app/api.

export type Forfait = {
  readonly priceGnf: number;
  readonly durationMinutes: number;
};

/**
 * Formate un montant en Francs Guinéens avec séparateur de milliers.
 * NOTE: formatage manuel plutôt que Intl.NumberFormat("fr-FR") — ce dernier
 * insère une espace fine insécable (U+202F) dont le rendu varie selon la
 * version ICU du moteur JS ; un espace classique est plus prévisible pour
 * un affichage cohérent sur tous les téléphones bas de gamme ciblés.
 */
export function formatGnf(amount: number): string {
  const withThousandsSeparator = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${withThousandsSeparator} GNF`;
}

/** Convertit une durée en minutes vers un libellé lisible (ex: "2h30"). */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder}min`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h${String(remainder).padStart(2, "0")}`;
}

/**
 * Calcule le montant total à facturer pour un forfait.
 * NOTE: fonction volontairement isolée même si triviale aujourd'hui —
 * c'est ici que viendront les futures règles de réduction/promo (Phase 2),
 * sans avoir à toucher au reste du flux d'achat.
 */
export function computeTicketAmount(forfait: Forfait): number {
  return forfait.priceGnf;
}

const VOUCHER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // NOTE: exclut les caractères ambigus (0/O, 1/I)

/**
 * Génère un code voucher lisible par un humain (ex: "K7X9-QW3R").
 * NOTE: la génération est pure (dépend uniquement du randomFn injecté),
 * ce qui permet de la tester de façon déterministe en injectant un faux
 * générateur aléatoire dans les tests.
 */
export function generateVoucherCode(
  randomFn: () => number = Math.random,
): string {
  const pick = (): string =>
    VOUCHER_ALPHABET[Math.floor(randomFn() * VOUCHER_ALPHABET.length)] ?? "A";

  const block = (): string => Array.from({ length: 4 }, pick).join("");
  return `${block()}-${block()}`;
}
