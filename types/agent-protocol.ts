import { z } from "zod";

// NOTE: contrat d'échange entre la plateforme et l'agent local MikroTik
// (mode "agent", routeurs sans IP publique). Partagé tel quel par les deux
// côtés — app/api/agent/* et agent/ — pour qu'une évolution du protocole ne
// puisse pas diverger silencieusement entre serveur et agent (rules.md #1 :
// toute donnée externe est validée par zod avant usage).

/** En-tête HTTP portant l'identifiant du routeur que l'agent représente. */
export const AGENT_ROUTER_ID_HEADER = "x-router-id";

export const createHotspotUserPayloadSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(64),
  durationMinutes: z.number().int().positive(),
  dataCapMb: z.number().int().positive().optional(),
});
export type CreateHotspotUserPayload = z.infer<typeof createHotspotUserPayloadSchema>;

export const revokeHotspotUserPayloadSchema = z.object({
  username: z.string().min(1).max(64),
});
export type RevokeHotspotUserPayload = z.infer<typeof revokeHotspotUserPayloadSchema>;

/** Commande telle que l'agent la reçoit, payload déjà décodé et typé. */
export const agentCommandSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("CREATE_HOTSPOT_USER"),
    payload: createHotspotUserPayloadSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("REVOKE_HOTSPOT_USER"),
    payload: revokeHotspotUserPayloadSchema,
  }),
]);
export type AgentCommand = z.infer<typeof agentCommandSchema>;
export type AgentCommandType = AgentCommand["type"];

/**
 * Corps du polling. `dryRun` sert à `npm run agent -- --check` : vérifier la
 * connexion sans réserver de commandes, qui sinon resteraient bloquées
 * jusqu'à leur redistribution.
 */
export const agentPollRequestSchema = z.object({
  dryRun: z.boolean().default(false),
});
export type AgentPollRequest = z.infer<typeof agentPollRequestSchema>;

export const agentPollResponseSchema = z.object({
  commands: z.array(agentCommandSchema),
  pollIntervalMs: z.number().int().positive(),
});
export type AgentPollResponse = z.infer<typeof agentPollResponseSchema>;

export const agentCommandResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), reason: z.string().min(1).max(500) }),
]);
export type AgentCommandResult = z.infer<typeof agentCommandResultSchema>;
