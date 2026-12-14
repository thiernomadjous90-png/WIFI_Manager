import { beforeEach, describe, expect, it } from "vitest";
import { POST as poll } from "@/app/api/agent/poll/route";
import { POST as postResult } from "@/app/api/agent/commands/[commandId]/result/route";
import { db } from "@/lib/db";
import { createAgentMikrotikClient } from "@/services/mikrotik/agent-client";
import { createDispatchingMikrotikClient } from "@/services/mikrotik/dispatching-client";
import type { MikrotikClient } from "@/services/mikrotik/client";
import { agentPollResponseSchema, type AgentCommandResult } from "@/types/agent-protocol";
import {
  agentRequest,
  createTestAgentRouter,
  createTestOperator,
  createTestRouter,
  createTestZoneWithForfait,
  resetDatabase,
} from "./helpers";

// NOTE: délais raccourcis pour que les cas d'attente dépassée restent rapides.
const fastClient = createAgentMikrotikClient({
  pickupTimeoutMs: 1_500,
  executionGraceMs: 500,
  checkIntervalMs: 50,
});

const voucher = { username: "AB12-CD34", password: "AB12-CD34", durationMinutes: 60 };

/** Simule un agent local : poll jusqu'à recevoir une commande, puis répond. */
async function simulateAgent(
  credentials: { readonly routerId: string; readonly token: string },
  result: AgentCommandResult,
): Promise<void> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await poll(agentRequest("http://localhost/api/agent/poll", credentials));
    const { commands } = agentPollResponseSchema.parse(await response.json());
    const command = commands[0];
    if (command) {
      await postResult(
        agentRequest(`http://localhost/api/agent/commands/${command.id}/result`, credentials, result),
        { params: { commandId: command.id } },
      );
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Aucune commande reçue par l'agent simulé");
}

describe("client MikroTik du mode agent", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("crée l'utilisateur Hotspot via l'agent et attend sa confirmation", async () => {
    const { router, token } = await createTestAgentRouter();

    const [result] = await Promise.all([
      fastClient.createHotspotUser({ routerId: router.id, ...voucher }),
      simulateAgent({ routerId: router.id, token }, { ok: true }),
    ]);

    expect(result).toEqual({ ok: true });
  });

  it("remonte l'échec signalé par l'agent", async () => {
    const { router, token } = await createTestAgentRouter();

    const [result] = await Promise.all([
      fastClient.createHotspotUser({ routerId: router.id, ...voucher }),
      simulateAgent({ routerId: router.id, token }, { ok: false, reason: "Hotspot désactivé" }),
    ]);

    expect(result).toEqual({ ok: false, reason: "Hotspot désactivé" });
  });

  it("échoue immédiatement, sans créer de commande, si l'agent est hors ligne", async () => {
    const { router } = await createTestAgentRouter({ lastSeenAt: new Date(Date.now() - 5 * 60_000) });

    const result = await fastClient.createHotspotUser({ routerId: router.id, ...voucher });

    expect(result).toEqual({ ok: false, reason: "Agent local hors ligne" });
    expect(await db.routerCommand.count()).toBe(0);
  });

  it("annule la commande si l'agent ne la récupère pas à temps", async () => {
    const { router } = await createTestAgentRouter();

    const result = await fastClient.createHotspotUser({ routerId: router.id, ...voucher });

    expect(result.ok).toBe(false);
    const command = await db.routerCommand.findFirstOrThrow({ where: { routerId: router.id } });
    expect(command.status).toBe("FAILED");
  });

  it("considère l'agent en ligne d'après son dernier polling", async () => {
    const online = await createTestAgentRouter();
    const offline = await createTestAgentRouter({ lastSeenAt: null });

    expect(await fastClient.pingRouter(online.router.id)).toBe(true);
    expect(await fastClient.pingRouter(offline.router.id)).toBe(false);
  });
});

describe("aiguillage selon le mode du routeur", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  const tagged = (tag: string): MikrotikClient => ({
    createHotspotUser: async () => ({ ok: false, reason: tag }),
    revokeHotspotUser: async () => ({ ok: false, reason: tag }),
    pingRouter: async () => false,
  });
  const dispatching = createDispatchingMikrotikClient({
    direct: tagged("direct"),
    agent: tagged("agent"),
  });

  it("envoie chaque routeur vers le client de son mode", async () => {
    const { router: agentRouter } = await createTestAgentRouter();
    const operator = await createTestOperator();
    const { zone } = await createTestZoneWithForfait(operator.id);
    const directRouter = await createTestRouter(zone.id);

    expect(await dispatching.createHotspotUser({ routerId: agentRouter.id, ...voucher })).toEqual({
      ok: false,
      reason: "agent",
    });
    expect(await dispatching.createHotspotUser({ routerId: directRouter.id, ...voucher })).toEqual({
      ok: false,
      reason: "direct",
    });
    expect(await dispatching.revokeHotspotUser("inconnu", "AB12-CD34")).toEqual({
      ok: false,
      reason: "Routeur introuvable",
    });
  });
});
