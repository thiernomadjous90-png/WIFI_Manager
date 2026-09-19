"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDuration, formatGnf } from "@/lib/pricing";

export type ForfaitRow = {
  readonly id: string;
  readonly name: string;
  readonly durationMinutes: number;
  readonly priceGnf: number;
  readonly isActive: boolean;
};

type ForfaitsListProps = {
  readonly forfaits: readonly ForfaitRow[];
};

export function ForfaitsList({ forfaits }: ForfaitsListProps): ReactElement {
  if (forfaits.length === 0) {
    return <p className="mt-4 text-sm text-slate-500">Aucun forfait pour l&apos;instant.</p>;
  }

  return (
    <ul className="mt-4 flex flex-col gap-2">
      {forfaits.map((forfait) => (
        <ForfaitRowItem key={forfait.id} forfait={forfait} />
      ))}
    </ul>
  );
}

function ForfaitRowItem({ forfait }: { readonly forfait: ForfaitRow }): ReactElement {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleActive(): Promise<void> {
    setIsSubmitting(true);
    setError(null);

    const response = await fetch(`/api/forfaits/${forfait.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !forfait.isActive }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setError("Impossible de mettre à jour ce forfait.");
      return;
    }

    router.refresh();
  }

  return (
    <li
      className={`rounded-lg px-3 py-2 text-sm ${
        forfait.isActive ? "bg-slate-50" : "bg-slate-100 text-slate-400"
      }`}
    >
      <div className="flex items-center justify-between">
        <span>
          {forfait.name} — {formatDuration(forfait.durationMinutes)}
          {!forfait.isActive && <span className="ml-2 text-xs">(désactivé)</span>}
        </span>
        <span className="flex items-center gap-3">
          <span className={forfait.isActive ? "font-medium" : "font-medium line-through"}>
            {formatGnf(forfait.priceGnf)}
          </span>
          <button
            type="button"
            onClick={() => void toggleActive()}
            disabled={isSubmitting}
            className="text-xs font-medium text-brand hover:underline disabled:opacity-60"
          >
            {isSubmitting ? "..." : forfait.isActive ? "Désactiver" : "Réactiver"}
          </button>
        </span>
      </div>
      {error !== null && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
