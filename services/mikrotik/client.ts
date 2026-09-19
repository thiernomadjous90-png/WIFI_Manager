// NOTE: interface volontairement indépendante de toute librairie RouterOS
// concrète (rules.md #8 — ne jamais inventer une intégration). Le connecteur
// réel implémente cette interface sans changer le reste de l'application.

import { RouterosMikrotikClient } from "./routeros-client";

export type CreateHotspotUserInput = {
  readonly routerId: string;
  readonly username: string;
  readonly password: string;
  readonly durationMinutes: number;
  readonly dataCapMb?: number;
};

export type CreateHotspotUserResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

export interface MikrotikClient {
  createHotspotUser(input: CreateHotspotUserInput): Promise<CreateHotspotUserResult>;
  revokeHotspotUser(routerId: string, username: string): Promise<CreateHotspotUserResult>;
  pingRouter(routerId: string): Promise<boolean>;
}

/**
 * Implémentation MOCK, utilisée tant que l'intégration RouterOS API réelle
 * n'est pas branchée. Elle simule un succès systématique après un court
 * délai réseau, pour permettre de développer et tester tout le flux
 * paiement → voucher → activation sans routeur physique.
 *
 * TODO (bloquant avant mise en production) : remplacer par un vrai client
 * RouterOS API (connexion directe si IP publique dispo, ou communication
 * avec l'agent local sinon — voir PRD.md §9 et le risque associé §11).
 */
export class MockMikrotikClient implements MikrotikClient {
  async createHotspotUser(
    input: CreateHotspotUserInput,
  ): Promise<CreateHotspotUserResult> {
    await simulateNetworkDelay();
    if (!input.username || !input.password) {
      return { ok: false, reason: "Identifiants voucher invalides" };
    }
    return { ok: true };
  }

  async revokeHotspotUser(): Promise<CreateHotspotUserResult> {
    await simulateNetworkDelay();
    return { ok: true };
  }

  async pingRouter(): Promise<boolean> {
    await simulateNetworkDelay();
    return true;
  }
}

async function simulateNetworkDelay(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 150));
}

export function getMikrotikClient(): MikrotikClient {
  // NOTE: point d'extension unique — bascule vers le vrai client RouterOS
  // dès que MIKROTIK_PROVIDER=routeros et les identifiants du routeur sont
  // configurés (voir dashboard "Connecter le routeur"), sans toucher au
  // reste du code applicatif.
  if (process.env.MIKROTIK_PROVIDER === "routeros") {
    return new RouterosMikrotikClient();
  }
  return new MockMikrotikClient();
}
