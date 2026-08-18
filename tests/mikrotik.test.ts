import { describe, expect, it } from "vitest";
import { MockMikrotikClient } from "@/services/mikrotik/client";

describe("MockMikrotikClient", () => {
  it("crée un utilisateur hotspot avec des identifiants valides", async () => {
    const client = new MockMikrotikClient();
    const result = await client.createHotspotUser({
      routerId: "router_1",
      username: "AB12-CD34",
      password: "AB12-CD34",
      durationMinutes: 60,
    });
    expect(result.ok).toBe(true);
  });

  it("échoue si les identifiants du voucher sont vides", async () => {
    const client = new MockMikrotikClient();
    const result = await client.createHotspotUser({
      routerId: "router_1",
      username: "",
      password: "",
      durationMinutes: 60,
    });
    expect(result.ok).toBe(false);
  });
});
