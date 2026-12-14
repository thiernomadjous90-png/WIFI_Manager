// Client MikroTik du mode "direct" : la plateforme se connecte elle-même au
// routeur de l'exploitant via son IP publique.

import { decryptSecret } from "@/lib/crypto";
import {
  createHotspotUserOnRouter,
  pingRouterosRouter,
  revokeHotspotUserOnRouter,
  type RouterosConnection,
} from "./routeros-hotspot";
import type {
  CreateHotspotUserInput,
  CreateHotspotUserResult,
  MikrotikClient,
} from "./client";

// NOTE: import différé de la base de données (voir loadDirectModeConnection)
// plutôt qu'un import statique en haut de fichier. client.ts importe cette
// classe de façon statique pour la factory getMikrotikClient() — un import
// Prisma statique ici forcerait le chargement du client Prisma généré dès
// qu'on importe ne serait-ce que MockMikrotikClient, cassant l'isolation des
// tests unitaires du mock (rules.md #2) même quand MIKROTIK_PROVIDER=mock.

const NOT_DIRECT_MODE = "Routeur introuvable ou pas en mode direct";

/**
 * Implémentation réelle de MikrotikClient via l'API RouterOS, pour les
 * routeurs en mode "direct" (IP publique joignable). Les opérations elles-
 * mêmes sont dans routeros-hotspot.ts, partagées avec l'agent local.
 *
 * NOTE: le mode "agent" est géré par le client agent (agent-client.ts) —
 * cette classe ne doit jamais recevoir de routeur en mode "agent" (voir
 * dispatching-client.ts qui fait ce tri), mais chaque méthode revalide quand
 * même le mode ici en dernière ligne de défense : host/username/
 * encryptedPassword sont `null` en base pour un routeur agent, et on ne veut
 * jamais planter sur un decryptSecret(null).
 */
export class RouterosMikrotikClient implements MikrotikClient {
  async createHotspotUser(input: CreateHotspotUserInput): Promise<CreateHotspotUserResult> {
    const connection = await loadDirectModeConnection(input.routerId);
    if (!connection) return { ok: false, reason: NOT_DIRECT_MODE };
    return createHotspotUserOnRouter(connection, input);
  }

  async revokeHotspotUser(routerId: string, username: string): Promise<CreateHotspotUserResult> {
    const connection = await loadDirectModeConnection(routerId);
    if (!connection) return { ok: false, reason: NOT_DIRECT_MODE };
    return revokeHotspotUserOnRouter(connection, username);
  }

  async pingRouter(routerId: string): Promise<boolean> {
    const connection = await loadDirectModeConnection(routerId);
    if (!connection) return false;
    return pingRouterosRouter(connection);
  }
}

/**
 * Relit le routeur en base et ne retourne une connexion QUE s'il est bien en
 * mode "direct" avec tous les champs requis renseignés — sinon `null`.
 * Centralise cette vérification pour les 3 méthodes ci-dessus.
 */
async function loadDirectModeConnection(routerId: string): Promise<RouterosConnection | null> {
  const { db } = await import("@/lib/db");
  const router = await db.mikrotikRouter.findUnique({ where: { id: routerId } });

  if (
    !router ||
    router.connectionMode !== "direct" ||
    !router.host ||
    !router.username ||
    !router.encryptedPassword
  ) {
    return null;
  }

  return {
    host: router.host,
    apiPort: router.apiPort,
    username: router.username,
    password: decryptSecret(router.encryptedPassword),
  };
}
