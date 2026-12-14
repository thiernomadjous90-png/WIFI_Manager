import { beforeEach, describe, expect, it } from "vitest";
import { POST as poll } from "@/app/api/agent/poll/route";
import { POST as postResult } from "@/app/api/agent/commands/[commandId]/result/route";
import { db } from "@/lib/db";
import { enqueueAgentCommand } from "@/features/mikrotik/agentQueue";
import { agentPollResponseSchema } from "@/types/agent-protocol";
import { agentRequest, createTestAgentRouter, resetDatabase } from "./helpers";

const POLL_URL = "http://localhost/api/agent/poll";
const resultUrl = (commandId: string): string =>
  `http://localhost/api/agent/commands/${commandId}/result`;

const voucherPayload = { username: "AB12-CD34", password: "AB12-CD34", durationMinutes: 60 };

describe("POST /api/agent/poll", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("refuse un agent sans jeton ou avec un jeton incorrect", async () => {
    const { router } = await createTestAgentRouter();

    const withoutToken = await poll(new Request(POLL_URL, { method: "POST" }));
    expect(withoutToken.status).toBe(401);

    const wrongToken = await poll(agentRequest(POLL_URL, { routerId: router.id, token: "x".repeat(64) }));
    expect(wrongToken.status).toBe(401);
  });

  it("marque l'agent en ligne et lui distribue ses commandes en attente", async () => {
    const { router, token } = await createTestAgentRouter({ lastSeenAt: null });
    const commandId = await enqueueAgentCommand(router.id, "CREATE_HOTSPOT_USER", voucherPayload);

    const response = await poll(agentRequest(POLL_URL, { routerId: router.id, token }));
    expect(response.status).toBe(200);

    const body = agentPollResponseSchema.parse(await response.json());
    expect(body.commands).toEqual([
      { id: commandId, type: "CREATE_HOTSPOT_USER", payload: voucherPayload },
    ]);

    const command = await db.routerCommand.findUniqueOrThrow({ where: { id: commandId } });
    expect(command.status).toBe("DISPATCHED");
    const updatedRouter = await db.mikrotikRouter.findUniqueOrThrow({ where: { id: router.id } });
    expect(updatedRouter.lastSeenAt).not.toBeNull();

    // Une commande déjà distribuée n'est pas renvoyée au polling suivant.
    const second = agentPollResponseSchema.parse(
      await (await poll(agentRequest(POLL_URL, { routerId: router.id, token }))).json(),
    );
    expect(second.commands).toEqual([]);
  });

  it("en mode dryRun, valide l'agent sans réserver ses commandes", async () => {
    const { router, token } = await createTestAgentRouter({ lastSeenAt: null });
    const commandId = await enqueueAgentCommand(router.id, "CREATE_HOTSPOT_USER", voucherPayload);

    const response = await poll(agentRequest(POLL_URL, { routerId: router.id, token }, { dryRun: true }));
    const body = agentPollResponseSchema.parse(await response.json());

    expect(body.commands).toEqual([]);
    const command = await db.routerCommand.findUniqueOrThrow({ where: { id: commandId } });
    expect(command.status).toBe("PENDING");
  });

  it("ne distribue jamais les commandes d'un autre routeur", async () => {
    const mine = await createTestAgentRouter();
    const other = await createTestAgentRouter();
    await enqueueAgentCommand(other.router.id, "CREATE_HOTSPOT_USER", voucherPayload);

    const response = await poll(agentRequest(POLL_URL, { routerId: mine.router.id, token: mine.token }));
    const body = agentPollResponseSchema.parse(await response.json());
    expect(body.commands).toEqual([]);
  });
});

describe("POST /api/agent/commands/[commandId]/result", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("enregistre le succès d'une commande distribuée", async () => {
    const { router, token } = await createTestAgentRouter();
    const commandId = await enqueueAgentCommand(router.id, "CREATE_HOTSPOT_USER", voucherPayload);
    await poll(agentRequest(POLL_URL, { routerId: router.id, token }));

    const response = await postResult(
      agentRequest(resultUrl(commandId), { routerId: router.id, token }, { ok: true }),
      { params: { commandId } },
    );
    expect(response.status).toBe(200);

    const command = await db.routerCommand.findUniqueOrThrow({ where: { id: commandId } });
    expect(command.status).toBe("DONE");
    expect(command.completedAt).not.toBeNull();
  });

  it("refuse de clôturer la commande d'un autre routeur", async () => {
    const mine = await createTestAgentRouter();
    const other = await createTestAgentRouter();
    const commandId = await enqueueAgentCommand(other.router.id, "CREATE_HOTSPOT_USER", voucherPayload);

    const response = await postResult(
      agentRequest(resultUrl(commandId), { routerId: mine.router.id, token: mine.token }, { ok: true }),
      { params: { commandId } },
    );
    expect(response.status).toBe(404);

    const command = await db.routerCommand.findUniqueOrThrow({ where: { id: commandId } });
    expect(command.status).toBe("PENDING");
  });

  it("rejette un résultat mal formé", async () => {
    const { router, token } = await createTestAgentRouter();
    const commandId = await enqueueAgentCommand(router.id, "CREATE_HOTSPOT_USER", voucherPayload);

    const response = await postResult(
      agentRequest(resultUrl(commandId), { routerId: router.id, token }, { ok: false }),
      { params: { commandId } },
    );
    expect(response.status).toBe(400);
  });
});
