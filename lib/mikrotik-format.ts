// NOTE: fonctions pures (rules.md #2) — RouterOS attend des formats précis
// pour les champs "limit-uptime" (durée) et "limit-bytes-total" (volume),
// isolés ici pour rester testables sans connexion réseau réelle.

/**
 * Convertit une durée en minutes vers le format de durée RouterOS
 * (ex: "01:30:00" pour 1h30, "2d00:00:00" pour 2 jours pile).
 * NOTE: RouterOS accepte le format [Nd]HH:MM:SS pour les champs de type
 * "time" — voir la doc officielle du champ limit-uptime des utilisateurs
 * Hotspot.
 */
export function formatRouterosDuration(totalMinutes: number): string {
  const totalSeconds = Math.max(0, Math.round(totalMinutes)) * 60;
  const days = Math.floor(totalSeconds / 86_400);
  const remainderAfterDays = totalSeconds % 86_400;
  const hours = Math.floor(remainderAfterDays / 3_600);
  const minutes = Math.floor((remainderAfterDays % 3_600) / 60);
  const seconds = remainderAfterDays % 60;

  const pad = (value: number): string => String(value).padStart(2, "0");
  const time = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return days > 0 ? `${days}d${time}` : time;
}

/**
 * Message lisible pour une erreur levée par node-routeros.
 * NOTE: la librairie peut lever une erreur au message vide (constaté sur un
 * routeur injoignable) — on se rabat alors sur son code système (ex:
 * ECONNREFUSED), puis sur un message générique, pour ne jamais remonter un
 * motif d'échec vide.
 */
export function describeRouterosError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.trim() !== "") return error.message;
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code !== "") return `Connexion au routeur impossible (${code})`;
  }
  return "Erreur de connexion au routeur MikroTik";
}

/** Convertit un volume en mégaoctets vers des octets (attendu par RouterOS). */
export function megabytesToBytes(megabytes: number): number {
  return Math.max(0, Math.round(megabytes)) * 1024 * 1024;
}

/**
 * Un nom d'utilisateur/mot de passe de voucher ne doit contenir que des
 * caractères sûrs pour l'API RouterOS (pas d'espace, de guillemet, etc.).
 * NOTE: nos codes voucher (lib/pricing.ts::generateVoucherCode) respectent
 * déjà cette contrainte par construction, mais on valide quand même ici en
 * dernière ligne de défense avant d'envoyer une commande au routeur —
 * rules.md #1, ne jamais faire confiance à une donnée sans la valider au
 * point où elle est utilisée.
 */
export function isSafeRouterosIdentifier(value: string): boolean {
  return /^[A-Za-z0-9-]{1,64}$/.test(value);
}
