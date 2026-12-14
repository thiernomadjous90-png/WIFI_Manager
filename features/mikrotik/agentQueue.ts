// File de commandes du mode "agent" (table RouterCommand).
//
// NOTE: un routeur sans IP publique ne peut pas être contacté par la
// plateforme. Le serveur dépose donc une commande en base, l'agent local
// vient la chercher par polling HTTP (app/api/agent/poll), l'exécute sur le
// routeur en LAN, puis poste le résultat (app/api/agent/commands/[id]/result).
// Ce module regroupe toutes les écritures en base de ce cycle de vie :
// PENDING → DISPATCHED → DONE | FAILED.

import { db } from "@/lib/db";
import { isDispatchStale, toAgentCommand } from "@/lib/agent-protocol";
import type {
  AgentCommand,
  AgentCommandResult,
  AgentCommandType,
} from "@/types/agent-protocol";

const MAX_COMMANDS_PER_POLL = 10;

export async function enqueueAgentCommand(
  routerId: string,
  type: AgentCommandType,
  payload: AgentCommand["payload"],
): Promise<string> {
  const command = await db.routerCommand.create({
    data: { routerId, type, payload: JSON.stringify(payload) },
  });
  return command.id;
}

/** Enregistre que l'agent vient de se manifester (sert au statut en ligne). */
export async function markAgentSeen(routerId: string, now: Date): Promise<void> {
  await db.mikrotikRouter.update({
    where: { id: routerId },
    data: { isOnline: true, lastSeenAt: now },
  });
}

/**
 * Réserve les commandes à transmettre à l'agent : les PENDING, plus les
 * DISPATCHED restées trop longtemps sans résultat (agent redémarré).
 *
 * NOTE: chaque réservation est un updateMany conditionné sur l'état lu juste
 * avant (verrou optimiste) : si deux pollings se chevauchent, une même
 * commande n'est distribuée qu'à un seul d'entre eux.
 */
export async function claimAgentCommands(routerId: string, now: Date): Promise<AgentCommand[]> {
  const candidates = await db.routerCommand.findMany({
    where: { routerId, status: { in: ["PENDING", "DISPATCHED"] } },
    orderBy: { createdAt: "asc" },
    take: MAX_COMMANDS_PER_POLL * 2,
  });

  const claimable = candidates
    .filter((row) => row.status === "PENDING" || isDispatchStale(row.dispatchedAt, now))
    .slice(0, MAX_COMMANDS_PER_POLL);

  const claimed = await Promise.all(
    claimable.map(async (row) => {
      const command = toAgentCommand(row);
      if (command === null) {
        await db.routerCommand.update({
          where: { id: row.id },
          data: { status: "FAILED", result: failureJson("Commande corrompue"), completedAt: now },
        });
        return null;
      }
      const { count } = await db.routerCommand.updateMany({
        where: { id: row.id, status: row.status, dispatchedAt: row.dispatchedAt },
        data: { status: "DISPATCHED", dispatchedAt: now },
      });
      return count === 1 ? command : null;
    }),
  );

  return claimed.filter((command): command is AgentCommand => command !== null);
}

export type RecordResultOutcome = "recorded" | "not_found" | "already_completed";

/**
 * Enregistre le résultat renvoyé par l'agent. Le filtre sur routerId garantit
 * qu'un agent ne peut jamais clôturer la commande d'un autre routeur
 * (rules.md #9, isolation multi-tenant).
 */
export async function recordAgentCommandResult(
  routerId: string,
  commandId: string,
  result: AgentCommandResult,
  now: Date,
): Promise<RecordResultOutcome> {
  const command = await db.routerCommand.findFirst({ where: { id: commandId, routerId } });
  if (!command) return "not_found";

  const { count } = await db.routerCommand.updateMany({
    where: { id: commandId, status: { in: ["PENDING", "DISPATCHED"] } },
    data: {
      status: result.ok ? "DONE" : "FAILED",
      result: JSON.stringify(result),
      completedAt: now,
    },
  });
  return count === 1 ? "recorded" : "already_completed";
}

/**
 * Annule une commande que l'agent n'a pas encore récupérée. Retourne false si
 * elle a déjà été distribuée (l'agent est peut-être en train de l'exécuter).
 */
export async function cancelPendingAgentCommand(commandId: string, reason: string): Promise<boolean> {
  const { count } = await db.routerCommand.updateMany({
    where: { id: commandId, status: "PENDING" },
    data: { status: "FAILED", result: failureJson(reason), completedAt: new Date() },
  });
  return count === 1;
}

/** Lit l'état final d'une commande, ou null si elle n'est pas encore terminée. */
export async function readAgentCommandOutcome(commandId: string): Promise<AgentCommandResult | null> {
  const command = await db.routerCommand.findUnique({ where: { id: commandId } });
  if (!command) return { ok: false, reason: "Commande introuvable" };
  if (command.status === "DONE") return { ok: true };
  if (command.status === "FAILED") {
    return { ok: false, reason: readFailureReason(command.result) };
  }
  return null;
}

function failureJson(reason: string): string {
  return JSON.stringify({ ok: false, reason });
}

function readFailureReason(resultJson: string | null): string {
  if (resultJson === null) return "Échec de la commande sur le routeur";
  try {
    const parsed: unknown = JSON.parse(resultJson);
    if (typeof parsed === "object" && parsed !== null && "reason" in parsed) {
      const reason = (parsed as { reason: unknown }).reason;
      if (typeof reason === "string") return reason;
    }
  } catch {
    // Résultat illisible : on retombe sur le message générique ci-dessous.
  }
  return "Échec de la commande sur le routeur";
}
