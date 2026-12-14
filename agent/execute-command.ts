// Exécution d'une commande reçue de la plateforme sur le routeur local.

import {
  createHotspotUserOnRouter,
  revokeHotspotUserOnRouter,
  type RouterosConnection,
} from "@/services/mikrotik/routeros-hotspot";
import type { AgentCommand, AgentCommandResult } from "@/types/agent-protocol";

// NOTE: les opérations RouterOS sont exactement celles du mode direct
// (services/mikrotik/routeros-hotspot.ts) : un routeur se comporte de la
// même façon qu'il soit piloté par le serveur ou par l'agent.
export async function executeCommand(
  connection: RouterosConnection,
  command: AgentCommand,
): Promise<AgentCommandResult> {
  switch (command.type) {
    case "CREATE_HOTSPOT_USER":
      return createHotspotUserOnRouter(connection, command.payload);
    case "REVOKE_HOTSPOT_USER":
      return revokeHotspotUserOnRouter(connection, command.payload.username);
  }
}
