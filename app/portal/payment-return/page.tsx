"use client";

import type { ReactElement } from "react";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 20; // NOTE: ~40s max — au-delà, le webhook a probablement un souci réseau côté exploitant/agrégateur, pas la peine de faire attendre indéfiniment le client.

type TicketStatusResponse = {
  readonly status: string;
  readonly voucherCode: string | null;
};

// NOTE: cette page est la return_url que CinetPay ouvre dans le navigateur
// du client après son paiement sur son téléphone. Le vrai traitement
// (activation du voucher) se fait côté serveur via le webhook, qui peut
// arriver quelques secondes après le retour du client — d'où le polling.
//
// NOTE: Next.js exige que tout composant utilisant useSearchParams() soit
// enveloppé dans une <Suspense> au niveau de la page (voir la même note
// dans app/portal/mock-checkout/page.tsx) — sinon le build de production
// échoue.
export default function PaymentReturnPage(): ReactElement {
  return (
    <Suspense fallback={null}>
      <PaymentReturnContent />
    </Suspense>
  );
}

function PaymentReturnContent(): ReactElement {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") ?? "";
  const [status, setStatus] = useState<"waiting" | "activated" | "failed" | "timeout">("waiting");
  const [voucherCode, setVoucherCode] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;

    let attempts = 0;
    let cancelled = false;

    async function poll(): Promise<void> {
      attempts += 1;
      try {
        const response = await fetch(`/api/tickets/status?reference=${encodeURIComponent(reference)}`);
        if (response.ok) {
          const body = (await response.json()) as TicketStatusResponse;
          if (body.status === "ACTIVATED" && body.voucherCode) {
            if (!cancelled) {
              setVoucherCode(body.voucherCode);
              setStatus("activated");
            }
            return;
          }
          if (body.status === "FAILED") {
            if (!cancelled) setStatus("failed");
            return;
          }
        }
      } catch {
        // NOTE: on ignore les erreurs réseau ponctuelles et on retente
        // simplement au prochain intervalle, plutôt que d'afficher une
        // erreur pour un simple raté de connexion passager.
      }

      if (attempts >= MAX_POLL_ATTEMPTS) {
        if (!cancelled) setStatus("timeout");
        return;
      }
      setTimeout(() => void poll(), POLL_INTERVAL_MS);
    }

    void poll();
    return () => {
      cancelled = true;
    };
  }, [reference]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      {status === "waiting" && (
        <>
          <h1 className="text-xl font-bold">Vérification du paiement...</h1>
          <p className="text-slate-600">Merci de patienter quelques secondes.</p>
        </>
      )}

      {status === "activated" && (
        <>
          <h1 className="text-xl font-bold text-green-700">Vous êtes connecté !</h1>
          <p className="text-slate-600">Votre code d&apos;accès :</p>
          <p className="rounded-lg bg-slate-100 px-6 py-3 text-2xl font-mono font-bold tracking-wider">
            {voucherCode}
          </p>
        </>
      )}

      {status === "failed" && (
        <>
          <h1 className="text-xl font-bold text-red-600">Paiement échoué</h1>
          <p className="text-slate-600">Retournez au portail pour réessayer.</p>
        </>
      )}

      {status === "timeout" && (
        <>
          <h1 className="text-xl font-bold text-amber-600">Ça prend plus de temps que prévu</h1>
          <p className="text-slate-600">
            Si le paiement a bien été débité, contactez l&apos;exploitant du site avec votre référence.
          </p>
        </>
      )}
    </main>
  );
}
