"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import type { SubscriptionPlanId } from "@/lib/subscription-plans";

type SubscribeButtonProps = {
  readonly plan: SubscriptionPlanId;
  readonly label: string;
  // NOTE: passé par la page si l'exploitant n'a pas encore de téléphone
  // enregistré — on le demande une seule fois avant le tout premier paiement.
  readonly needsPhone: boolean;
};

export function SubscribeButton({ plan, label, needsPhone }: SubscribeButtonProps): ReactElement {
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick(): Promise<void> {
    if (needsPhone && phone.trim() === "") {
      setError("Entre ton numéro Mobile Money pour continuer.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const response = await fetch("/api/subscription/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(needsPhone ? { plan, buyerPhone: phone } : { plan }),
    });

    if (!response.ok) {
      setIsSubmitting(false);
      const body: unknown = await response.json().catch(() => null);
      const message =
        typeof body === "object" && body !== null && "error" in body
          ? String((body as { error: unknown }).error)
          : "Impossible de lancer le paiement.";
      setError(message);
      return;
    }

    const body: unknown = await response.json();
    const checkoutUrl =
      typeof body === "object" &&
      body !== null &&
      "checkoutUrl" in body &&
      typeof (body as { checkoutUrl: unknown }).checkoutUrl === "string"
        ? (body as { checkoutUrl: string }).checkoutUrl
        : null;

    if (checkoutUrl !== null) {
      window.location.href = checkoutUrl;
    } else {
      setIsSubmitting(false);
      setError("Réponse inattendue du serveur.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {needsPhone && (
        <input
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+224 6XX XX XX XX"
          aria-label="Numéro Mobile Money"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      )}
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={isSubmitting}
        className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {isSubmitting ? "Redirection..." : label}
      </button>
      {error !== null && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
