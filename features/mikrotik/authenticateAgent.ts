// Authentification des requêtes de l'agent local MikroTik.
//
// NOTE: l'agent n'a pas de session exploitant — il s'identifie par
// l'identifiant de son routeur (en-tête x-router-id) et le jeton secret
// affiché une seule fois à l'exploitant lors de la configuration (stocké
// chiffré en base, voir connectRouter.ts). Le routeur retourné ici est la
// seule ressource sur laquelle la requête a le droit d'agir (rules.md #9).

import { db } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { agentTokensMatch } from "@/lib/agent-token";
import { parseBearerToken } from "@/lib/agent-protocol";
import { AGENT_ROUTER_ID_HEADER } from "@/types/agent-protocol";

export type AuthenticatedAgent = { readonly routerId: string };

export async function authenticateAgent(request: Request): Promise<AuthenticatedAgent | null> {
  const routerId = request.headers.get(AGENT_ROUTER_ID_HEADER);
  const token = parseBearerToken(request.headers.get("authorization"));
  if (!routerId || !token) return null;

  const router = await db.mikrotikRouter.findUnique({
    where: { id: routerId },
    select: { id: true, connectionMode: true, encryptedAgentToken: true },
  });
  if (!router || router.connectionMode !== "agent" || !router.encryptedAgentToken) {
    return null;
  }

  return agentTokensMatch(token, decryptSecret(router.encryptedAgentToken))
    ? { routerId: router.id }
    : null;
}
