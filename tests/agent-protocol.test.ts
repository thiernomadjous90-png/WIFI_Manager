import { describe, expect, it } from "vitest";
import {
  AGENT_DISPATCH_STALE_MS,
  AGENT_ONLINE_THRESHOLD_MS,
  isAgentOnline,
  isDispatchStale,
  nextPollDelayMs,
  parseBearerToken,
  toAgentCommand,
  truncateReason,
} from "@/lib/agent-protocol";
import { agentTokensMatch } from "@/lib/agent-token";

const NOW = new Date("2026-12-14T12:00:00Z");
const ago = (ms: number): Date => new Date(NOW.getTime() - ms);

describe("isAgentOnline", () => {
  it("est hors ligne si l'agent ne s'est jamais manifesté", () => {
    expect(isAgentOnline(null, NOW)).toBe(false);
  });

  it("est en ligne jusqu'au seuil, hors ligne au-delà", () => {
    expect(isAgentOnline(ago(AGENT_ONLINE_THRESHOLD_MS), NOW)).toBe(true);
    expect(isAgentOnline(ago(AGENT_ONLINE_THRESHOLD_MS + 1), NOW)).toBe(false);
  });
});

describe("isDispatchStale", () => {
  it("considère une commande jamais distribuée comme redistribuable", () => {
    expect(isDispatchStale(null, NOW)).toBe(true);
  });

  it("ne redistribue qu'après le délai d'expiration", () => {
    expect(isDispatchStale(ago(AGENT_DISPATCH_STALE_MS), NOW)).toBe(false);
    expect(isDispatchStale(ago(AGENT_DISPATCH_STALE_MS + 1), NOW)).toBe(true);
  });
});

describe("nextPollDelayMs", () => {
  it("utilise l'intervalle normal sans échec", () => {
    expect(nextPollDelayMs(0, 3_000)).toBe(3_000);
  });

  it("double à chaque échec et plafonne à une minute", () => {
    expect(nextPollDelayMs(1, 3_000)).toBe(6_000);
    expect(nextPollDelayMs(2, 3_000)).toBe(12_000);
    expect(nextPollDelayMs(10, 3_000)).toBe(60_000);
  });
});

describe("parseBearerToken", () => {
  it("extrait le jeton d'un en-tête Bearer", () => {
    expect(parseBearerToken("Bearer abc123")).toBe("abc123");
    expect(parseBearerToken("bearer  abc123 ")).toBe("abc123");
  });

  it("rejette un en-tête absent ou mal formé", () => {
    expect(parseBearerToken(null)).toBeNull();
    expect(parseBearerToken("Basic abc123")).toBeNull();
    expect(parseBearerToken("Bearer")).toBeNull();
  });
});

describe("agentTokensMatch", () => {
  it("accepte le bon jeton et refuse les autres, quelle que soit leur longueur", () => {
    expect(agentTokensMatch("secret-token", "secret-token")).toBe(true);
    expect(agentTokensMatch("secret-tokeX", "secret-token")).toBe(false);
    expect(agentTokensMatch("short", "secret-token")).toBe(false);
  });
});

describe("toAgentCommand", () => {
  it("décode une commande de création valide", () => {
    const command = toAgentCommand({
      id: "cmd_1",
      type: "CREATE_HOTSPOT_USER",
      payload: JSON.stringify({ username: "AB12-CD34", password: "AB12-CD34", durationMinutes: 60 }),
    });
    expect(command).toEqual({
      id: "cmd_1",
      type: "CREATE_HOTSPOT_USER",
      payload: { username: "AB12-CD34", password: "AB12-CD34", durationMinutes: 60 },
    });
  });

  it("rejette un JSON corrompu, un payload incomplet ou un type inconnu", () => {
    expect(toAgentCommand({ id: "c", type: "CREATE_HOTSPOT_USER", payload: "{oops" })).toBeNull();
    expect(
      toAgentCommand({ id: "c", type: "CREATE_HOTSPOT_USER", payload: '{"username":"A"}' }),
    ).toBeNull();
    expect(toAgentCommand({ id: "c", type: "PING", payload: "{}" })).toBeNull();
  });
});

describe("truncateReason", () => {
  it("laisse intact un message court et tronque un message trop long", () => {
    expect(truncateReason("échec")).toBe("échec");
    expect(truncateReason("x".repeat(600))).toHaveLength(500);
  });

  it("ne renvoie jamais un motif vide", () => {
    expect(truncateReason("")).toBe("Échec sans message d'erreur");
    expect(truncateReason("   ")).toBe("Échec sans message d'erreur");
  });
});
