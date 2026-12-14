// Client MikroTik du mode "agent" : la plateforme ne parle pas au routeur,
// elle dépose une commande que l'agent local installé chez l'exploitant
// viendra chercher (voir features/mikrotik/agentQueue.ts).

import { isAgentOnline } from "@/lib/agent-protocol";
import type { AgentCommand, AgentCommandType } from "@/types/agent-protocol";
import type {
  CreateHotspotUserInput,
  CreateHotspotUserResult,
  MikrotikClient,
} from "./client";

// NOTE: imports différés de la base (voir loadQueue / loadAgentRouter), pour
// la même raison que dans routeros-client.ts : client.ts importe ce module
// statiquement et les tests unitaires du mock ne doivent pas charger Prisma.

export type AgentClientOptions = {
  /** Délai max avant que l'agent récupère la commande. */
  readonly pickupTimeoutMs: number;
  /** Délai supplémentaire laissé à une commande déjà récupérée pour aboutir. */
  readonly executionGraceMs: number;
  /** Fréquence de relecture du statut de la commande en base. */
  readonly checkIntervalMs: number;
};

// NOTE: délais volontairement courts — cette attente se fait pendant le
// traitement du webhook de paiement, que activateTicket.ts peut répéter
// jusqu'à 3 fois. L'agent pollant toutes les 3 s, 10 s suffisent largement
// à un agent en ligne pour récupérer la commande.
export const DEFAULT_AGENT_CLIENT_OPTIONS: AgentClientOptions = {
  pickupTimeoutMs: 10_000,
  executionGraceMs: 10_000,
  checkIntervalMs: 500,
};

export function createAgentMikrotikClient(
  options: AgentClientOptions = DEFAULT_AGENT_CLIENT_OPTIONS,
): MikrotikClient {
  return {
    createHotspotUser: (input: CreateHotspotUserInput) =>
      runAgentCommand(input.routerId, "CREATE_HOTSPOT_USER", {
        username: input.username,
        password: input.password,
        durationMinutes: input.durationMinutes,
        ...(input.dataCapMb !== undefined ? { dataCapMb: input.dataCapMb } : {}),
      }, options),

    revokeHotspotUser: (routerId: string, username: string) =>
      runAgentCommand(routerId, "REVOKE_HOTSPOT_USER", { username }, options),

    // NOTE: pas de commande PING envoyée au routeur : l'agent poll toutes les
    // quelques secondes, son dernier passage suffit à dire s'il est en ligne.
    pingRouter: async (routerId: string) => {
      const router = await loadAgentRouter(routerId);
      return router !== null && isAgentOnline(router.lastSeenAt, new Date());
    },
  };
}

async function runAgentCommand(
  routerId: string,
  type: AgentCommandType,
  payload: AgentCommand["payload"],
  options: AgentClientOptions,
): Promise<CreateHotspotUserResult> {
  const router = await loadAgentRouter(routerId);
  if (router === null) {
    return { ok: false, reason: "Routeur introuvable ou pas en mode agent" };
  }
  // NOTE: échec immédiat si l'agent ne s'est pas manifesté récemment, plutôt
  // que de faire attendre le webhook de paiement pour rien. Le ticket reste
  // alors PAID (voir activateTicket.ts) et pourra être réactivé.
  if (!isAgentOnline(router.lastSeenAt, new Date())) {
    return { ok: false, reason: "Agent local hors ligne" };
  }

  const queue = await loadQueue();
  const commandId = await queue.enqueueAgentCommand(routerId, type, payload);

  const pickedUpOutcome = await waitForOutcome(commandId, options.pickupTimeoutMs, options);
  if (pickedUpOutcome !== null) return pickedUpOutcome;

  const cancelled = await queue.cancelPendingAgentCommand(
    commandId,
    "L'agent n'a pas récupéré la commande à temps",
  );
  if (cancelled) {
    return { ok: false, reason: "L'agent local n'a pas répondu à temps" };
  }

  // NOTE: l'agent a récupéré la commande mais n'a pas encore répondu (routeur
  // lent) — on lui laisse un délai de grâce avant d'abandonner l'attente.
  const lateOutcome = await waitForOutcome(commandId, options.executionGraceMs, options);
  return lateOutcome ?? { ok: false, reason: "Commande toujours en cours sur le routeur" };
}

async function waitForOutcome(
  commandId: string,
  timeoutMs: number,
  options: AgentClientOptions,
): Promise<CreateHotspotUserResult | null> {
  const queue = await loadQueue();
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const outcome = await queue.readAgentCommandOutcome(commandId);
    if (outcome !== null) return outcome;
    await sleep(Math.min(options.checkIntervalMs, Math.max(0, deadline - Date.now())));
  }
  return queue.readAgentCommandOutcome(commandId);
}

async function loadAgentRouter(
  routerId: string,
): Promise<{ readonly lastSeenAt: Date | null } | null> {
  const { db } = await import("@/lib/db");
  const router = await db.mikrotikRouter.findUnique({ where: { id: routerId } });
  if (!router || router.connectionMode !== "agent") return null;
  return { lastSeenAt: router.lastSeenAt };
}

async function loadQueue() {
  return import("@/features/mikrotik/agentQueue");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
