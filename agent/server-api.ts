// Appels HTTP de l'agent vers la plateforme WiFi Manager.

import {
  AGENT_ROUTER_ID_HEADER,
  agentPollResponseSchema,
  type AgentCommandResult,
  type AgentPollRequest,
  type AgentPollResponse,
} from "@/types/agent-protocol";
import type { AgentConfig } from "./config";

const REQUEST_TIMEOUT_MS = 15_000;

export type ServerCallResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: string; readonly unauthorized: boolean };

export async function pollServer(
  config: AgentConfig,
  request: AgentPollRequest = { dryRun: false },
): Promise<ServerCallResult<AgentPollResponse>> {
  const response = await postJson(config, "/api/agent/poll", request);
  if (!response.ok) return response;

  // NOTE: la réponse du serveur est une donnée externe pour l'agent — validée
  // par le même schéma zod que celui utilisé côté serveur (rules.md #1).
  const parsed = agentPollResponseSchema.safeParse(response.value);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, reason: "Réponse du serveur invalide", unauthorized: false };
}

export async function sendCommandResult(
  config: AgentConfig,
  commandId: string,
  result: AgentCommandResult,
): Promise<ServerCallResult<unknown>> {
  return postJson(config, `/api/agent/commands/${encodeURIComponent(commandId)}/result`, result);
}

async function postJson(
  config: AgentConfig,
  path: string,
  body: unknown,
): Promise<ServerCallResult<unknown>> {
  try {
    const response = await fetch(`${config.serverUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`,
        [AGENT_ROUTER_ID_HEADER]: config.routerId,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: `HTTP ${response.status} sur ${path}`,
        unauthorized: response.status === 401,
      };
    }
    return { ok: true, value: (await response.json()) as unknown };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Erreur réseau",
      unauthorized: false,
    };
  }
}
