// Opérations Hotspot sur un routeur MikroTik via l'API RouterOS (port 8728).
//
// NOTE: module partagé par les deux chemins d'accès au routeur — le serveur
// en mode "direct" (routeros-client.ts) et l'agent local en mode "agent"
// (agent/). Il ne dépend ni de la base ni du chiffrement : il reçoit des
// identifiants déjà en clair, ce qui permet à l'agent de l'utiliser sans
// embarquer Prisma. Les commandes RouterOS utilisées ici sont celles déjà
// en place dans le mode direct (rules.md #8, ne rien inventer).

import { RouterOSAPI } from "node-routeros";
import {
  describeRouterosError,
  formatRouterosDuration,
  isSafeRouterosIdentifier,
  megabytesToBytes,
} from "@/lib/mikrotik-format";

const CONNECT_TIMEOUT_SECONDS = 10;

export type RouterosConnection = {
  readonly host: string;
  readonly apiPort: number;
  readonly username: string;
  readonly password: string;
};

export type HotspotUserSpec = {
  readonly username: string;
  readonly password: string;
  readonly durationMinutes: number;
  readonly dataCapMb?: number;
};

export type RouterosOperationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

export async function createHotspotUserOnRouter(
  connection: RouterosConnection,
  user: HotspotUserSpec,
): Promise<RouterosOperationResult> {
  if (!isSafeRouterosIdentifier(user.username) || !isSafeRouterosIdentifier(user.password)) {
    return { ok: false, reason: "Identifiants voucher invalides pour RouterOS" };
  }

  return withConnection(connection, async (conn) => {
    // NOTE: création idempotente — si l'utilisateur existe déjà, c'est qu'une
    // tentative précédente avec le même code voucher a abouti (commande agent
    // redistribuée après un redémarrage, ou nouvelle tentative après un
    // délai dépassé). Les codes voucher étant aléatoires sur ~10^12
    // combinaisons, une collision avec un autre client est négligeable.
    const existing = await conn.write("/ip/hotspot/user/print", [`?name=${user.username}`]);
    if (extractInternalId(existing) !== null) {
      return { ok: true };
    }

    const params = [
      `=name=${user.username}`,
      `=password=${user.password}`,
      `=limit-uptime=${formatRouterosDuration(user.durationMinutes)}`,
      ...(user.dataCapMb !== undefined
        ? [`=limit-bytes-total=${megabytesToBytes(user.dataCapMb)}`]
        : []),
    ];
    await conn.write("/ip/hotspot/user/add", params);
    return { ok: true };
  });
}

export async function revokeHotspotUserOnRouter(
  connection: RouterosConnection,
  username: string,
): Promise<RouterosOperationResult> {
  if (!isSafeRouterosIdentifier(username)) {
    return { ok: false, reason: "Nom d'utilisateur invalide" };
  }

  return withConnection(connection, async (conn) => {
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

/** Vérifie seulement que la connexion et l'authentification RouterOS réussissent. */
export async function pingRouterosRouter(connection: RouterosConnection): Promise<boolean> {
  const result = await withConnection(connection, async () => ({ ok: true as const }));
  return result.ok;
}

/**
 * Ouvre une connexion RouterOS, exécute l'action fournie, puis ferme
 * systématiquement la connexion (succès ou échec) — évite de laisser des
 * connexions ouvertes s'accumuler sur le routeur en cas d'erreur.
 */
async function withConnection(
  connection: RouterosConnection,
  action: (conn: RouterOSAPI) => Promise<RouterosOperationResult>,
): Promise<RouterosOperationResult> {
  const conn = new RouterOSAPI({
    host: connection.host,
    port: connection.apiPort,
    user: connection.username,
    password: connection.password,
    timeout: CONNECT_TIMEOUT_SECONDS,
  });

  try {
    await conn.connect();
    return await action(conn);
  } catch (error) {
    return { ok: false, reason: describeRouterosError(error) };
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
