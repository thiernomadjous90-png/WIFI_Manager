import type { ReactElement } from "react";
import { WifiArcGlyph } from "@/components/WifiArcGlyph";
import { formatGnf } from "@/lib/pricing";

type AdminHeroProps = {
  readonly subscriptionRevenueGnf: number;
  readonly activeSubscriptions: number;
  readonly totalOperators: number;
  readonly totalZones: number;
  readonly atRiskCount: number;
};

export function AdminHero({
  subscriptionRevenueGnf,
  activeSubscriptions,
  totalOperators,
  totalZones,
  atRiskCount,
}: AdminHeroProps): ReactElement {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-white/10 px-6 py-14 sm:px-10 sm:py-20"
    >
      <WifiArcGlyph className="pointer-events-none absolute -right-6 -top-6 h-72 w-72 text-teal-300/10 sm:h-[26rem] sm:w-[26rem]" />

      <div className="relative">
        <h1
          id="hero-heading"
          className="font-[family-name:var(--font-admin-display)] text-lg font-medium text-teal-200/80"
        >
          Revenu d&apos;abonnement encaissé
        </h1>
        <p className="mt-2 font-[family-name:var(--font-admin-display)] text-5xl font-bold tabular-nums text-white sm:text-7xl">
          {formatGnf(subscriptionRevenueGnf)}
        </p>

        <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-6 border-t border-white/10 pt-8">
          <div>
            <dt className="text-sm text-white/50">Abonnements actifs</dt>
            <dd className="mt-1 font-[family-name:var(--font-admin-display)] text-2xl font-semibold tabular-nums text-white">
              {activeSubscriptions} <span className="text-base font-normal text-white/40">/ {totalOperators}</span>
            </dd>
          </div>
          <div className="border-l border-white/10 pl-10">
            <dt className="text-sm text-white/50">Zones WiFi connectées</dt>
            <dd className="mt-1 font-[family-name:var(--font-admin-display)] text-2xl font-semibold tabular-nums text-white">
              {totalZones}
            </dd>
          </div>
          {atRiskCount > 0 && (
            <div className="border-l border-white/10 pl-10">
              <dt className="text-sm text-rose-300/80">À relancer</dt>
              <dd className="mt-1 font-[family-name:var(--font-admin-display)] text-2xl font-semibold tabular-nums text-rose-300">
                {atRiskCount} exploitant{atRiskCount > 1 ? "s" : ""} en retard de paiement
              </dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  );
}
