"use client";

import type { ReactElement } from "react";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isSubscriptionReference } from "@/lib/payment-reference";

// NOTE: page de simulation utilisée uniquement tant que l'agrégateur de
// paiement réel n'est pas branché (voir services/payment/aggregator.ts).
// Elle imite l'écran de confirmation Mobile Money le temps du développement,
// pour les deux flux possibles : achat de ticket (avec voucher) et paiement
// d'abonnement exploitant (sans voucher).
//
// NOTE: Next.js exige que tout composant utilisant useSearchParams() soit
// enveloppé dans une <Suspense> au niveau de la page, sinon le build de
// production échoue ("should be wrapped in a suspense boundary") — voir
// https://nextjs.org/docs/messages/missing-suspense-with-csr-bailout. On
// isole donc la logique dans un composant interne, et la page par défaut
// ne fait que l'envelopper.
export default function MockCheckoutPage(): ReactElement {
  return (
    <Suspense fallback={null}>
      <MockCheckoutContent />
    </Suspense>
  );
}

function MockCheckoutContent(): ReactElement {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") ?? "";
  const [outcome, setOutcome] = useState<"pending" | "voucher" | "subscription" | "error">(
    "pending",
  );
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmPayment(): Promise<void> {
    setIsConfirming(true);
    setError(null);

    const response = await fetch("/api/payments/mock-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });

    setIsConfirming(false);

    if (!response.ok) {
      setError("Échec de la confirmation.");
      return;
    }

    const body: unknown = await response.json();
    const parsedVoucher =
      typeof body === "object" &&
      body !== null &&
      "voucherCode" in body &&
      typeof (body as { voucherCode: unknown }).voucherCode === "string"
        ? (body as { voucherCode: string }).voucherCode
        : null;

    if (parsedVoucher !== null) {
      setVoucherCode(parsedVoucher);
      setOutcome("voucher");
    } else if (isSubscriptionReference(reference)) {
      setOutcome("subscription");
    } else {
      setError("Paiement enregistré mais activation en attente.");
    }
  }

  if (outcome === "voucher") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-bold text-green-700">Vous êtes connecté !</h1>
        <p className="text-slate-600">Votre code d&apos;accès :</p>
        <p className="rounded-lg bg-slate-100 px-6 py-3 text-2xl font-mono font-bold tracking-wider">
          {voucherCode}
        </p>
      </main>
    );
  }

  if (outcome === "subscription") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-bold text-green-700">Abonnement activé !</h1>
        <p className="text-slate-600">
          Ton abonnement est maintenant actif. Tu peux retourner à ton tableau de bord.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-bold">Confirmation du paiement</h1>
      <p className="text-sm text-slate-500">Référence : {reference}</p>
      <p className="text-slate-600">
        (Écran de simulation — en production, cette étape se passe sur
        l&apos;application Orange Money / MTN MoMo du client.)
      </p>
      {error !== null && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void confirmPayment()}
        disabled={isConfirming}
        className="rounded-lg bg-brand px-6 py-3 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {isConfirming ? "Confirmation..." : "Simuler le paiement réussi"}
      </button>
    </main>
  );
}
