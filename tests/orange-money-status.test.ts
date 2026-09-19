import { describe, expect, it } from "vitest";
import { mapOrangeMoneyStatus } from "@/lib/orange-money-status";

describe("mapOrangeMoneyStatus", () => {
  it("mappe SUCCESS vers success", () => {
    expect(mapOrangeMoneyStatus("SUCCESS")).toBe("success");
  });

  it("mappe INITIATED et PENDING vers pending", () => {
    expect(mapOrangeMoneyStatus("INITIATED")).toBe("pending");
    expect(mapOrangeMoneyStatus("PENDING")).toBe("pending");
  });

  it("mappe EXPIRED, FAILED et toute autre valeur vers failed", () => {
    expect(mapOrangeMoneyStatus("EXPIRED")).toBe("failed");
    expect(mapOrangeMoneyStatus("FAILED")).toBe("failed");
    expect(mapOrangeMoneyStatus("UNKNOWN")).toBe("failed");
  });
});
