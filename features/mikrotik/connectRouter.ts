import { db } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { generateAgentToken } from "@/lib/agent-token";
import { getMikrotikClient } from "@/services/mikrotik/client";
import type { CreateRouterInput } from "@/types/schemas";

export type RouterConnectionOutcome = {
  readonly router: {
    readonly id: string;
    readonly zoneId: string;
    readonly host: string | null;
    readonly connectionMode: string;
    readonly isOnline: boolean;
  };
  // NOTE: présent uniquement en mode agent, uniquement lors de CETTE
  // réponse — jamais réaffichable ensuite (rules.md #9).
  readonly agentToken: string | null;
};

/**
 * Applique une configuration de routeur (identifiants direct OU jeton
 * agent) à un enregistrement MikrotikRouter donné, teste la connexion si
 * pertinent, et retourne le résultat prêt à renvoyer au client.
 *
 * NOTE: fonction partagée entre la création (POST /api/routers) et la
 * modification (PATCH /api/routers/[routerId]) — un exploitant qui se
 * trompe de mot de passe doit pouvoir corriger sa config sans repartir de
 * zéro (voir l'audit qui a motivé cet ajout).
 */
export async function applyRouterConnection(
  routerId: string,
  zoneId: string,
  input: CreateRouterInput,
): Promise<RouterConnectionOutcome> {
  const isAgentMode = input.connectionMode === "agent";
  const plainAgentToken = isAgentMode ? generateAgentToken() : null;

  await db.mikrotikRouter.update({
    where: { id: routerId },
    data: {
      host: input.host ?? null,
      apiPort: input.apiPort,
      username: input.username ?? null,
      encryptedPassword: input.password ? encryptSecret(input.password) : null,
      connectionMode: input.connectionMode,
      // NOTE: on efface l'ancien jeton dès qu'on repasse par ici, qu'on soit
      // en train d'en générer un nouveau (mode agent) ou de quitter ce mode
      // (mode direct) — un jeton qui ne serait plus affiché nulle part ne
      // doit pas rester valide indéfiniment (rules.md #9).
      encryptedAgentToken: plainAgentToken ? encryptSecret(plainAgentToken) : null,
      isOnline: false,
      lastSeenAt: null,
    },
  });

  // NOTE: en mode "direct", on teste la connexion immédiatement — un
  // identifiant faux doit être signalé tout de suite. En mode "agent", un
  // ping échouerait systématiquement tant que l'agent local n'est pas
  // relancé avec le nouveau jeton, donc inutile de tester ici.
  let isReachable = false;
  if (!isAgentMode) {
    const mikrotik = getMikrotikClient();
    isReachable = await mikrotik.pingRouter(routerId);
    await db.mikrotikRouter.update({
      where: { id: routerId },
      data: { isOnline: isReachable, lastSeenAt: isReachable ? new Date() : null },
    });
  }

  return {
    router: {
      id: routerId,
      zoneId,
      host: input.host ?? null,
      connectionMode: input.connectionMode,
      isOnline: isReachable,
    },
    agentToken: plainAgentToken,
  };
}
