import type { ReactElement } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PurchaseForm } from "@/components/PurchaseForm";
import { formatGnf, formatDuration } from "@/lib/pricing";

type PortalPageProps = {
  readonly params: { readonly zoneId: string };
};

// NOTE: page publique, non authentifiée — c'est ce que voit le client final
// après redirection automatique de son téléphone vers le portail captif
// (rules.md #4 — mobile-first, rendu serveur privilégié pour limiter le JS).
export default async function PortalPage({ params }: PortalPageProps): Promise<ReactElement> {
  const zone = await db.zone.findUnique({
    where: { id: params.zoneId },
    include: { forfaits: { where: { isActive: true }, orderBy: { priceGnf: "asc" } } },
  });

  if (!zone) {
    notFound();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <header className="mb-6 text-center">
        <h1 className="text-xl font-bold">{zone.name}</h1>
        <p className="text-sm text-slate-500">Choisissez votre forfait WiFi</p>
      </header>

      {zone.forfaits.length === 0 ? (
        <p className="text-center text-slate-500">Aucun forfait disponible pour le moment.</p>
      ) : (
        <PurchaseForm
          zoneId={zone.id}
          forfaits={zone.forfaits.map((f) => ({
            id: f.id,
            name: f.name,
            priceLabel: formatGnf(f.priceGnf),
            durationLabel: formatDuration(f.durationMinutes),
          }))}
        />
      )}
    </main>
  );
}
