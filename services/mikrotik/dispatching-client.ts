// Aiguillage entre les deux façons de joindre un routeur MikroTik.
//
// NOTE: le mode de connexion est propre à chaque routeur (choisi par
// l'exploitant dans le dashboard), pas global à la plateforme : un même
// serveur sert à la fois des routeurs à IP publique ("direct") et des
// routeurs derrière un agent local ("agent"). Ce client relit le mode du
// routeur visé et délègue au client correspondant.

import type {
  CreateHotspotUserInput,
  CreateHotspotUserResult,
  MikrotikClient,
} from "./client";

type ClientsByMode = {
  readonly direct: MikrotikClient;
  readonly agent: MikrotikClient;
};

export function createDispatchingMikrotikClient(clients: ClientsByMode): MikrotikClient {
  const pick = async (routerId: string): Promise<MikrotikClient | null> => {
    const { db } = await import("@/lib/db");
    const router = await db.mikrotikRouter.findUnique({
      where: { id: routerId },
      select: { connectionMode: true },
    });
    if (!router) return null;
    return router.connectionMode === "agent" ? clients.agent : clients.direct;
  };

  const notFound: CreateHotspotUserResult = { ok: false, reason: "Routeur introuvable" };

  return {
    createHotspotUser: async (input: CreateHotspotUserInput) => {
      const client = await pick(input.routerId);
      return client ? client.createHotspotUser(input) : notFound;
    },
    revokeHotspotUser: async (routerId: string, username: string) => {
      const client = await pick(routerId);
      return client ? client.revokeHotspotUser(routerId, username) : notFound;
    },
    pingRouter: async (routerId: string) => {
      const client = await pick(routerId);
      return client ? client.pingRouter(routerId) : false;
    },
  };
}
