import type { ReactElement } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { formatGnf, formatDuration } from "@/lib/pricing";
import { ConnectRouterForm } from "@/components/ConnectRouterForm";
import { CreateForfaitForm } from "@/components/CreateForfaitForm";

type ZoneDetailPageProps = {
  readonly params: { readonly zoneId: string };
};

export default async function ZoneDetailPage({
  params,
}: ZoneDetailPageProps): Promise<ReactElement> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const zone = await db.zone.findFirst({
    where: { id: params.zoneId, operatorId: session.operatorId },
    include: {
      router: true,
      forfaits: { orderBy: { createdAt: "desc" } },
      tickets: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!zone) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:underline">
        ← Retour aux zones
      </Link>
      <h1 className="mb-8 mt-2 text-2xl font-bold">{zone.name}</h1>

      <section aria-labelledby="router-section" className="mb-8 rounded-xl border border-slate-200 bg-white p-5">
        <h2 id="router-section" className="mb-4 font-semibold">
          Routeur MikroTik
        </h2>
        {zone.router !== null ? (
          <p className="text-sm text-green-700">
            Connecté ({zone.router.host}, mode {zone.router.connectionMode})
          </p>
        ) : (
          <ConnectRouterForm zoneId={zone.id} />
        )}
      </section>

      <section aria-labelledby="forfaits-section" className="mb-8 rounded-xl border border-slate-200 bg-white p-5">
        <h2 id="forfaits-section" className="mb-4 font-semibold">
          Forfaits
        </h2>
        <CreateForfaitForm zoneId={zone.id} />
        <ul className="mt-4 flex flex-col gap-2">
          {zone.forfaits.map((forfait) => (
            <li key={forfait.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span>
                {forfait.name} — {formatDuration(forfait.durationMinutes)}
              </span>
              <span className="font-medium">{formatGnf(forfait.priceGnf)}</span>
            </li>
          ))}
        </ul>
        {zone.forfaits.length > 0 && (
          <p className="mt-4 text-sm text-slate-500">
            Portail captif client :{" "}
            <Link href={`/portal/${zone.id}`} className="text-brand hover:underline">
              /portal/{zone.id}
            </Link>
          </p>
        )}
      </section>

      <section aria-labelledby="sales-section" className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 id="sales-section" className="mb-4 font-semibold">
          Ventes récentes
        </h2>
        {zone.tickets.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune vente pour l&apos;instant.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Date</th>
                <th>Téléphone</th>
                <th>Montant</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {zone.tickets.map((ticket) => (
                <tr key={ticket.id} className="border-b border-slate-100">
                  <td className="py-2">{ticket.createdAt.toLocaleString("fr-FR")}</td>
                  <td>{ticket.buyerPhone}</td>
                  <td>{formatGnf(ticket.amountGnf)}</td>
                  <td>{ticket.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
