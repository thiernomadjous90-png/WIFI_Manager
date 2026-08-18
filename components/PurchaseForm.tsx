"use client";

import type { ReactElement } from "react";
import { useState } from "react";

type ForfaitOption = {
  readonly id: string;
  readonly name: string;
  readonly priceLabel: string;
  readonly durationLabel: string;
};

type PurchaseFormProps = {
  readonly zoneId: string;
  readonly forfaits: readonly ForfaitOption[];
};

export function PurchaseForm({ zoneId, forfaits }: PurchaseFormProps): ReactElement {
  const [selectedForfaitId, setSelectedForfaitId] = useState<string>(forfaits[0]?.id ?? "");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setStatus("submitting");
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const payload = {
      zoneId,
      forfaitId: selectedForfaitId,
      buyerPhone: String(formData.get("buyerPhone") ?? ""),
      paymentProvider: String(formData.get("paymentProvider") ?? "orange_money"),
    };

    const response = await fetch("/api/tickets/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      setStatus("error");
      setErrorMessage("Le paiement n'a pas pu être initié. Réessayez.");
      return;
    }

    const body: unknown = await response.json();
    const checkoutUrl = extractCheckoutUrl(body);
    if (checkoutUrl !== null) {
      window.location.href = checkoutUrl;
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Forfait</legend>
        {forfaits.map((forfait) => (
          <label
            key={forfait.id}
            className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-300 px-4 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand/5"
          >
            <span>
              <input
                type="radio"
                name="forfait"
                value={forfait.id}
                checked={selectedForfaitId === forfait.id}
                onChange={() => setSelectedForfaitId(forfait.id)}
                className="mr-2"
              />
              {forfait.name} — {forfait.durationLabel}
            </span>
            <span className="font-semibold">{forfait.priceLabel}</span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="buyerPhone" className="text-sm font-medium text-slate-700">
          Numéro de téléphone Mobile Money
        </label>
        <input
          id="buyerPhone"
          name="buyerPhone"
          type="tel"
          required
          placeholder="+224 6XX XX XX XX"
          className="rounded-lg border border-slate-300 px-3 py-2 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="paymentProvider" className="text-sm font-medium text-slate-700">
          Opérateur Mobile Money
        </label>
        <select
          id="paymentProvider"
          name="paymentProvider"
          className="rounded-lg border border-slate-300 px-3 py-2"
          defaultValue="orange_money"
        >
          <option value="orange_money">Orange Money</option>
          <option value="mtn_momo">MTN MoMo</option>
        </select>
      </div>

      {errorMessage !== null && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "submitting" || selectedForfaitId === ""}
        className="rounded-lg bg-brand px-4 py-3 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {status === "submitting" ? "Redirection vers le paiement..." : "Payer et se connecter"}
      </button>
    </form>
  );
}

function extractCheckoutUrl(body: unknown): string | null {
  if (
    typeof body === "object" &&
    body !== null &&
    "checkoutUrl" in body &&
    typeof (body as { checkoutUrl: unknown }).checkoutUrl === "string"
  ) {
    return (body as { checkoutUrl: string }).checkoutUrl;
  }
  return null;
}
