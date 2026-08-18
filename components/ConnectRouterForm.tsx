"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/FormField";

type ConnectRouterFormProps = {
  readonly zoneId: string;
};

export function ConnectRouterForm({ zoneId }: ConnectRouterFormProps): ReactElement {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/routers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        host: String(formData.get("host") ?? ""),
        apiPort: 8728,
        username: String(formData.get("username") ?? ""),
        password: String(formData.get("password") ?? ""),
        connectionMode: String(formData.get("connectionMode") ?? "direct"),
      }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setError("Connexion au routeur impossible. Vérifiez les identifiants.");
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      <FormField label="IP ou identifiant de l'agent" name="host" placeholder="192.168.88.1" />
      <FormField label="Nom d'utilisateur RouterOS" name="username" />
      <FormField label="Mot de passe RouterOS" name="password" type="password" />
      <div className="flex flex-col gap-1">
        <label htmlFor="connectionMode" className="text-sm font-medium text-slate-700">
          Mode de connexion
        </label>
        <select
          id="connectionMode"
          name="connectionMode"
          className="rounded-lg border border-slate-300 px-3 py-2"
          defaultValue="direct"
        >
          <option value="direct">IP publique directe</option>
          <option value="agent">Agent local (pas d&apos;IP publique)</option>
        </select>
      </div>
      {error !== null && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={isSubmitting}
        className="self-start rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {isSubmitting ? "Connexion..." : "Connecter le routeur"}
      </button>
    </form>
  );
}
