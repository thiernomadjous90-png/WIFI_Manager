import { describe, expect, it } from "vitest";
import {
  isSubscriptionReference,
  isTicketReference,
  makeSubscriptionReference,
  makeTicketReference,
} from "@/lib/payment-reference";

describe("makeTicketReference / isTicketReference", () => {
  it("génère une référence identifiable comme ticket", () => {
    const reference = makeTicketReference("abc123");
    expect(isTicketReference(reference)).toBe(true);
    expect(isSubscriptionReference(reference)).toBe(false);
  });
});

describe("makeSubscriptionReference / isSubscriptionReference", () => {
  it("génère une référence identifiable comme facture d'abonnement", () => {
    const reference = makeSubscriptionReference("abc123");
    expect(isSubscriptionReference(reference)).toBe(true);
    expect(isTicketReference(reference)).toBe(false);
  });
});

describe("préfixes de référence", () => {
  it("ne se confondent jamais entre eux", () => {
    const ticketRef = makeTicketReference("xyz");
    const subRef = makeSubscriptionReference("xyz");
    expect(ticketRef).not.toBe(subRef);
  });
});
