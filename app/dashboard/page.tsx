import type { ReactElement } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { CreateZoneForm } from "@/components/CreateZoneForm";

export default async function DashboardPage(): Promise<ReactElement> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  if (await isSubscriptionBlocked(session.operatorId)) {
    redirect("/dashboard/subscription?blocked=1");
  }

  const [zones, operator] = await Promise.all([
    db.zone.findMany({
      where: { operatorId: session.operatorId },
      include: { router: true, forfaits: true },
      orderBy: { createdAt: "desc" },
    }),
    db.operator.findUnique({ where: { id: session.operatorId }, select: { isAdmin: true } }),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mes zones WiFi</h1>
        <div className="flex items-center gap-4">
          {operator?.isAdmin === true && (
            <Link href="/admin" className="text-sm font-medium text-slate-700 hover:underline">
              Dashboard admin
            </Link>
          )}
          <Link href="/dashboard/subscription" className="text-sm text-brand hover:underline">
            Mon abonnement
          </Link>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="text-sm text-slate-500 hover:underline">
              Déconnexion
            </button>
          </form>
        </div>
      </header>

      <section aria-labelledby="new-zone" className="mb-10 rounded-xl border border-slate-200 bg-white p-5">
        <h2 id="new-zone" className="mb-4 font-semibold">
          Ajouter une nouvelle zone
        </h2>
        <CreateZoneForm />
      </section>

      <section aria-labelledby="zone-list">
        <h2 id="zone-list" className="sr-only">
          Liste des zones
        </h2>
        {zones.length === 0 ? (
          <p className="text-slate-500">Aucune zone pour l&apos;instant. Ajoutez-en une ci-dessus.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {zones.map((zone) => (
              <li key={zone.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <article>
                  <h3 className="font-semibold">{zone.name}</h3>
                  {zone.address !== null && (
                    <p className="text-sm text-slate-500">{zone.address}</p>
                  )}
                  <p className="mt-2 text-sm">
                    Routeur :{" "}
                    {zone.router !== null ? (
                      <span className="text-green-700">connecté</span>
                    ) : (
                      <span className="text-amber-600">non connecté</span>
                    )}
                  </p>
                  <p className="text-sm">{zone.forfaits.length} forfait(s) configuré(s)</p>
                  <Link
                    href={`/dashboard/zones/${zone.id}`}
                    className="mt-3 inline-block text-sm font-medium text-brand hover:underline"
                  >
                    Gérer cette zone →
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
