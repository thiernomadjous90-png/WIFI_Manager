import type { ReactElement } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { formatGnf } from "@/lib/pricing";
import { SUBSCRIPTION_PLANS, isSubscriptionExpired } from "@/lib/subscription-plans";
import { SubscribeButton } from "@/components/SubscribeButton";

export default async function SubscriptionPage(): Promise<ReactElement> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const subscription = await db.subscription.findUnique({
    where: { operatorId: session.operatorId },
  });
  const operator = await db.operator.findUnique({
    where: { id: session.operatorId },
    select: { phone: true },
  });
  const needsPhone = !operator?.phone;

  const expired = subscription ? isSubscriptionExpired(subscription.currentPeriodEnd, new Date()) : true;

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:underline">
        ← Retour au tableau de bord
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold">Mon abonnement</h1>

      <section
        aria-labelledby="current-status"
        className={`mb-8 rounded-xl border p-5 ${
          expired ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"
        }`}
      >
        <h2 id="current-status" className="mb-2 font-semibold">
          Statut actuel
        </h2>
        {subscription ? (
          <>
            <p>
              Palier : <strong>{SUBSCRIPTION_PLANS[subscription.plan as keyof typeof SUBSCRIPTION_PLANS]?.label ?? subscription.plan}</strong>
              {" — "}
              Statut : <strong>{subscription.status}</strong>
            </p>
            <p className="text-sm text-slate-600">
              {expired ? "Expiré depuis le " : "Valide jusqu'au "}
              {subscription.currentPeriodEnd.toLocaleDateString("fr-FR")}
            </p>
            {expired && (
              <p className="mt-2 text-sm font-medium text-amber-700">
                Renouvelle ton abonnement ci-dessous pour continuer à utiliser la plateforme sans interruption.
              </p>
            )}
          </>
        ) : (
          <p className="text-slate-600">Aucun abonnement actif pour l&apos;instant.</p>
        )}
      </section>

      <section aria-labelledby="plans">
        <h2 id="plans" className="mb-4 font-semibold">
          Choisir / renouveler un palier
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(Object.keys(SUBSCRIPTION_PLANS) as Array<keyof typeof SUBSCRIPTION_PLANS>).map((planId) => {
            const plan = SUBSCRIPTION_PLANS[planId];
            return (
              <article key={planId} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold">{plan.label}</h3>
                <p className="text-lg font-bold">{formatGnf(plan.priceGnf)}<span className="text-sm font-normal text-slate-500"> / mois</span></p>
                <p className="text-sm text-slate-600">
                  {plan.maxRouters === null ? "Routeurs illimités" : `Jusqu'à ${plan.maxRouters} routeur(s)`}
                </p>
                <SubscribeButton
                  plan={planId}
                  label={subscription?.plan === planId ? "Renouveler" : "Choisir ce palier"}
                  needsPhone={needsPhone}
                />
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
