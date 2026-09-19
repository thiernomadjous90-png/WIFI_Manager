import { RouterOSAPI } from "node-routeros";
import { decryptSecret } from "@/lib/crypto";
import {
  formatRouterosDuration,
  isSafeRouterosIdentifier,
  megabytesToBytes,
} from "@/lib/mikrotik-format";
import type {
  CreateHotspotUserInput,
  CreateHotspotUserResult,
  MikrotikClient,
} from "./client";

// NOTE: import différé de la base de données (voir chaque méthode) plutôt
// qu'un import statique en haut de fichier. client.ts importe cette classe
// de façon statique pour la factory getMikrotikClient() — un import Prisma
// statique ici forcerait le chargement du client Prisma généré dès qu'on
// importe ne serait-ce que MockMikrotikClient, cassant l'isolation des
// tests unitaires du mock (rules.md #2, séparation effets de bord/logique
// pure) même quand MIKROTIK_PROVIDER=mock.

const CONNECT_TIMEOUT_SECONDS = 10;

/**
 * Implémentation réelle de MikrotikClient via l'API RouterOS (port 8728),
 * pour les routeurs en mode "direct" (IP publique joignable).
 *
 * NOTE: le mode "agent" est géré par AgentMikrotikClient — cette classe ne
 * doit jamais recevoir de routeur en mode "agent" (voir
 * DispatchingMikrotikClient qui fait ce tri), mais chaque méthode revalide
 * quand même le mode ici en dernière ligne de défense : host/username/
 * encryptedPassword sont `null` en base pour un routeur agent (voir
 * prisma/schema.prisma), et on ne veut jamais planter sur un decryptSecret(null)
 * si jamais cette classe était appelée par erreur sur le mauvais routeur.
 */
export class RouterosMikrotikClient implements MikrotikClient {
  async createHotspotUser(input: CreateHotspotUserInput): Promise<CreateHotspotUserResult> {
    if (!isSafeRouterosIdentifier(input.username) || !isSafeRouterosIdentifier(input.password)) {
      return { ok: false, reason: "Identifiants voucher invalides pour RouterOS" };
    }

    const credentials = await loadDirectModeCredentials(input.routerId);
    if (!credentials) return { ok: false, reason: "Routeur introuvable ou pas en mode direct" };

    return withConnection(credentials, async (conn) => {
      const params = [
        `=name=${input.username}`,
        `=password=${input.password}`,
        `=limit-uptime=${formatRouterosDuration(input.durationMinutes)}`,
      ];
      if (input.dataCapMb !== undefined) {
        params.push(`=limit-bytes-total=${megabytesToBytes(input.dataCapMb)}`);
      }
      await conn.write("/ip/hotspot/user/add", params);
      return { ok: true };
    });
  }

  async revokeHotspotUser(routerId: string, username: string): Promise<CreateHotspotUserResult> {
    if (!isSafeRouterosIdentifier(username)) {
      return { ok: false, reason: "Nom d'utilisateur invalide" };
    }

    const credentials = await loadDirectModeCredentials(routerId);
    if (!credentials) return { ok: false, reason: "Routeur introuvable ou pas en mode direct" };

    return withConnection(credentials, async (conn) => {
      // NOTE: RouterOS exige l'identifiant interne (".id", ex: "*3") pour
      // supprimer une entrée — on doit donc d'abord la retrouver par son nom.
      const matches = await conn.write("/ip/hotspot/user/print", [`?name=${username}`]);
      const internalId = extractInternalId(matches);
      if (!internalId) {
        return { ok: false, reason: "Utilisateur voucher introuvable sur le routeur" };
      }
      await conn.write("/ip/hotspot/user/remove", [`=.id=${internalId}`]);
      return { ok: true };
    });
  }

  async pingRouter(routerId: string): Promise<boolean> {
    const credentials = await loadDirectModeCredentials(routerId);
    if (!credentials) return false;

    const result = await withConnection(credentials, async () => ({ ok: true as const }));
    return result.ok;
  }
}

type RouterCredentials = {
  readonly host: string;
  readonly apiPort: number;
  readonly username: string;
  readonly encryptedPassword: string;
};

/**
 * Relit le routeur en base et ne retourne des identifiants QUE s'il est
 * bien en mode "direct" avec tous les champs requis renseignés — sinon
 * `null`. Centralise cette vérification pour les 3 méthodes ci-dessus
 * plutôt que de la dupliquer (et de risquer d'en oublier une, comme ce fut
 * le cas pour revokeHotspotUser/pingRouter avant ce correctif).
 */
async function loadDirectModeCredentials(routerId: string): Promise<RouterCredentials | null> {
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
    encryptedPassword: router.encryptedPassword,
  };
}

/**
 * Ouvre une connexion RouterOS, exécute l'action fournie, puis ferme
 * systématiquement la connexion (succès ou échec) — évite de laisser des
 * connexions ouvertes s'accumuler sur le routeur en cas d'erreur.
 */
async function withConnection(
  router: RouterCredentials,
  action: (conn: RouterOSAPI) => Promise<CreateHotspotUserResult>,
): Promise<CreateHotspotUserResult> {
  const conn = new RouterOSAPI({
    host: router.host,
    port: router.apiPort,
    user: router.username,
    password: decryptSecret(router.encryptedPassword),
    timeout: CONNECT_TIMEOUT_SECONDS,
  });

  try {
    await conn.connect();
    return await action(conn);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Erreur de connexion au routeur MikroTik",
    };
  } finally {
    conn.close();
  }
}

/**
 * Extrait le champ ".id" (ex: "*3") du premier résultat retourné par
 * /ip/hotspot/user/print. NOTE: le type de retour de node-routeros est
 * `any[]` côté librairie — on ne propage jamais ce `any` dans notre code
 * (rules.md #1), on le valide immédiatement ici avant de le réutiliser.
 */
function extractInternalId(matches: unknown): string | null {
  if (!Array.isArray(matches) || matches.length === 0) return null;
  const first: unknown = matches[0];
  if (
    typeof first === "object" &&
    first !== null &&
    ".id" in first &&
    typeof (first as { ".id": unknown })[".id"] === "string"
  ) {
    return (first as { ".id": string })[".id"];
  }
  return null;
}
