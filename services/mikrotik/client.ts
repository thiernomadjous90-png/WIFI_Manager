// NOTE: interface volontairement indépendante de toute librairie RouterOS
// concrète (rules.md #8 — ne jamais inventer une intégration). Le connecteur
// réel implémente cette interface sans changer le reste de l'application.

import { RouterosMikrotikClient } from "./routeros-client";
import { createAgentMikrotikClient } from "./agent-client";
import { createDispatchingMikrotikClient } from "./dispatching-client";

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
 * En production, MIKROTIK_PROVIDER=routeros active les vrais clients
 * (voir getMikrotikClient ci-dessous).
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
  // NOTE: point d'extension unique — avec MIKROTIK_PROVIDER=routeros, chaque
  // appel est aiguillé selon le mode du routeur visé : API RouterOS directe
  // ou file de commandes de l'agent local. Sans cette variable, tout reste
  // simulé (mock), y compris les routeurs en mode agent.
  if (process.env.MIKROTIK_PROVIDER === "routeros") {
    return createDispatchingMikrotikClient({
      direct: new RouterosMikrotikClient(),
      agent: createAgentMikrotikClient(),
    });
  }
  return new MockMikrotikClient();
}
