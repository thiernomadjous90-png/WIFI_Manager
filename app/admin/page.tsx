import type { ReactElement } from "react";
import Link from "next/link";
import { requireAdminOperator } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatGnf } from "@/lib/pricing";
import { isSubscriptionAtRisk } from "@/lib/admin-format";
import { computeEffectiveStatus } from "@/lib/subscription-plans";
import { AdminHero } from "@/components/AdminHero";
import { AdminOperatorsExplorer, type OperatorRow } from "@/components/AdminOperatorsExplorer";

export default async function AdminPage(): Promise<ReactElement> {
  const admin = await requireAdminOperator();

  const [totalOperators, totalZones, ticketRevenue, subscriptionRevenue, operators] =
    await Promise.all([
      db.operator.count(),
      db.zone.count(),
      db.ticket.aggregate({ _sum: { amountGnf: true }, where: { status: "ACTIVATED" } }),
      db.subscriptionInvoice.aggregate({ _sum: { amountGnf: true }, where: { status: "PAID" } }),
      db.operator.findMany({
        include: { subscription: true, _count: { select: { zones: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

  const now = new Date();

  // NOTE: statut calculé à la volée pour l'affichage (pas d'écriture en
  // base ici, contrairement à getEffectiveSubscription utilisé sur la page
  // de l'exploitant) — évite une centaine d'écritures DB à chaque
  // chargement du dashboard admin, tout en restant exact pour la lecture.
  const operatorRows: OperatorRow[] = operators.map((operator) => {
    const effectiveStatus = operator.subscription
      ? computeEffectiveStatus(operator.subscription.status, operator.subscription.currentPeriodEnd, now)
      : null;
    return {
      id: operator.id,
      name: operator.name,
      email: operator.email,
      createdAt: operator.createdAt,
      zoneCount: operator._count.zones,
      subscriptionPlan: operator.subscription?.plan ?? null,
      subscriptionStatus: effectiveStatus,
      currentPeriodEnd: operator.subscription?.currentPeriodEnd ?? null,
    };
  });

  const activeSubscriptions = operatorRows.filter((operator) => operator.subscriptionStatus === "ACTIVE").length;

  const atRiskCount = operatorRows.filter(
    (operator) => operator.subscriptionStatus !== null && isSubscriptionAtRisk(operator.subscriptionStatus),
  ).length;

  return (
    <main>
      <nav aria-label="Navigation admin" className="flex items-center justify-between px-6 py-4 sm:px-10">
        <span className="font-[family-name:var(--font-admin-display)] text-sm font-medium text-white/70">
          WiFi Manager · Admin
        </span>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-white/40">{admin.email}</span>
          <Link href="/dashboard" className="text-teal-300 hover:text-teal-200">
            Mon espace exploitant
          </Link>
        </div>
      </nav>

      <AdminHero
        subscriptionRevenueGnf={subscriptionRevenue._sum.amountGnf ?? 0}
        activeSubscriptions={activeSubscriptions}
        totalOperators={totalOperators}
        totalZones={totalZones}
        atRiskCount={atRiskCount}
      />

      <section aria-labelledby="operators-heading" className="px-6 py-10 sm:px-10">
        <div className="mb-6 flex items-baseline justify-between">
          <h2
            id="operators-heading"
            className="font-[family-name:var(--font-admin-display)] text-xl font-semibold text-white"
          >
            Exploitants
          </h2>
          <p className="text-sm text-white/40">
            {formatGnf(ticketRevenue._sum.amountGnf ?? 0)} de tickets vendus sur la plateforme
          </p>
        </div>
        <AdminOperatorsExplorer operators={operatorRows} />
      </section>
    </main>
  );
}
