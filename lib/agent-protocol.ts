import { agentCommandSchema, type AgentCommand } from "@/types/agent-protocol";

// NOTE: fonctions pures (rules.md #2) qui portent les règles temporelles du
// mode agent : quand considérer un agent hors ligne, quand redistribuer une
// commande restée sans réponse. Isolées ici pour être testées sans base ni
// réseau.

/** Intervalle de polling demandé à l'agent. */
export const AGENT_POLL_INTERVAL_MS = 3_000;

/**
 * Au-delà de ce délai sans polling, l'agent est considéré hors ligne.
 * NOTE: 10 intervalles de polling — tolère quelques requêtes perdues sur une
 * connexion instable (cas courant chez les exploitants) sans déclarer une
 * panne à tort.
 */
export const AGENT_ONLINE_THRESHOLD_MS = 30_000;

/**
 * Une commande distribuée mais restée sans résultat au-delà de ce délai est
 * redistribuée au prochain polling.
 * NOTE: couvre le cas d'un agent redémarré en pleine exécution. Sans risque
 * de doublon côté routeur : la création d'un utilisateur Hotspot déjà
 * existant est traitée comme un succès (voir routeros-hotspot.ts).
 */
export const AGENT_DISPATCH_STALE_MS = 60_000;

export function isAgentOnline(lastSeenAt: Date | null, now: Date): boolean {
  if (lastSeenAt === null) return false;
  return now.getTime() - lastSeenAt.getTime() <= AGENT_ONLINE_THRESHOLD_MS;
}

export function isDispatchStale(dispatchedAt: Date | null, now: Date): boolean {
  if (dispatchedAt === null) return true;
  return now.getTime() - dispatchedAt.getTime() > AGENT_DISPATCH_STALE_MS;
}

const MAX_AGENT_BACKOFF_MS = 60_000;

/**
 * Délai avant le prochain polling de l'agent.
 * NOTE: en cas d'échecs répétés (coupure internet chez l'exploitant, serveur
 * indisponible), on espace les tentatives de façon exponentielle jusqu'à
 * 1 minute, pour ne pas saturer une connexion déjà fragile.
 */
export function nextPollDelayMs(consecutiveFailures: number, baseIntervalMs: number): number {
  if (consecutiveFailures <= 0) return baseIntervalMs;
  return Math.min(MAX_AGENT_BACKOFF_MS, baseIntervalMs * 2 ** consecutiveFailures);
}

/**
 * Ramène un motif d'échec au format accepté par le protocole (1 à 500
 * caractères). NOTE: un motif vide ferait rejeter le résultat par le serveur
 * (400) et laisserait la commande bloquée — on le remplace donc toujours.
 */
export function truncateReason(reason: string, maxLength = 500): string {
  const trimmed = reason.trim();
  if (trimmed === "") return "Échec sans message d'erreur";
  return trimmed.length <= maxLength ? trimmed : `${trimmed.slice(0, maxLength - 1)}…`;
}

/** Extrait le jeton d'un en-tête `Authorization: Bearer <jeton>`. */
export function parseBearerToken(header: string | null): string | null {
  if (header === null) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

/**
 * Reconstruit une commande typée à partir d'une ligne RouterCommand (payload
 * stocké en JSON texte). Retourne null si la ligne est corrompue ou d'un type
 * inconnu de l'agent — elle ne doit alors jamais lui être envoyée.
 */
export function toAgentCommand(row: {
  readonly id: string;
  readonly type: string;
  readonly payload: string;
}): AgentCommand | null {
  const payload = safeJsonParse(row.payload);
  const parsed = agentCommandSchema.safeParse({ id: row.id, type: row.type, payload });
  return parsed.success ? parsed.data : null;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
