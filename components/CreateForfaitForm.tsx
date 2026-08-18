"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/FormField";

type CreateForfaitFormProps = {
  readonly zoneId: string;
};

export function CreateForfaitForm({ zoneId }: CreateForfaitFormProps): ReactElement {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/forfaits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        name: String(formData.get("name") ?? ""),
        durationMinutes: Number(formData.get("durationMinutes") ?? 0),
        priceGnf: Number(formData.get("priceGnf") ?? 0),
      }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setError("Impossible de créer le forfait.");
      return;
    }

    event.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <FormField label="Nom du forfait" name="name" placeholder="1 heure" />
      <FormField label="Durée (minutes)" name="durationMinutes" type="number" />
      <FormField label="Prix (GNF)" name="priceGnf" type="number" />
      {error !== null && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {isSubmitting ? "Ajout..." : "Ajouter le forfait"}
      </button>
    </form>
  );
}
