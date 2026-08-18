import type { ReactElement } from "react";
import Link from "next/link";

export default function HomePage(): ReactElement {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 px-6 text-center">
      <header>
        <h1 className="text-3xl font-bold text-brand-dark sm:text-4xl">
          Automatisez la vente de vos tickets WiFi
        </h1>
        <p className="mt-4 text-slate-600">
          Connectez votre routeur MikroTik, configurez vos forfaits, et laissez
          vos clients payer en Mobile Money — 24h/24, sans agent.
        </p>
      </header>

      <nav className="flex gap-4" aria-label="Actions principales">
        <Link
          href="/register"
          className="rounded-lg bg-brand px-6 py-3 font-medium text-white hover:bg-brand-dark"
        >
          Créer mon compte exploitant
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-slate-300 px-6 py-3 font-medium text-slate-700 hover:bg-slate-100"
        >
          Se connecter
        </Link>
      </nav>

      <section aria-labelledby="how-it-works" className="grid grid-cols-1 gap-6 pt-12 sm:grid-cols-3">
        <h2 id="how-it-works" className="sr-only">
          Comment ça marche
        </h2>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold">1. Connectez votre routeur</h3>
          <p className="mt-2 text-sm text-slate-600">
            Ajoutez votre zone et votre routeur MikroTik en quelques minutes.
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold">2. Configurez vos forfaits</h3>
          <p className="mt-2 text-sm text-slate-600">
            Définissez durée, volume de données et prix pour chaque forfait.
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold">3. Vendez automatiquement</h3>
          <p className="mt-2 text-sm text-slate-600">
            Vos clients paient en Mobile Money et sont connectés instantanément.
          </p>
        </article>
      </section>
    </main>
  );
}
