"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/FormField";

type ConnectRouterFormProps = {
  readonly zoneId: string;
  // NOTE: "edit" réutilise exactement le même formulaire pour corriger un
  // routeur mal configuré (PATCH) plutôt que d'en créer un nouveau (POST) —
  // voir l'audit qui a motivé cet ajout : avant ça, une erreur de mot de
  // passe bloquait la zone définitivement.
  readonly mode?: "create" | "edit";
  readonly routerId?: string;
  readonly initialConnectionMode?: "direct" | "agent";
  readonly onSuccess?: () => void;
};

export function ConnectRouterForm({
  zoneId,
  mode = "create",
  routerId,
  initialConnectionMode = "direct",
  onSuccess,
}: ConnectRouterFormProps): ReactElement {
  const router = useRouter();
  const [connectionMode, setConnectionMode] = useState<"direct" | "agent">(initialConnectionMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineWarning, setOfflineWarning] = useState(false);
  const [issuedAgentToken, setIssuedAgentToken] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setOfflineWarning(false);

    const formData = new FormData(event.currentTarget);
    const url = mode === "edit" ? `/api/routers/${routerId}` : "/api/routers";
    const response = await fetch(url, {
      method: mode === "edit" ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        host: connectionMode === "direct" ? String(formData.get("host") ?? "") : undefined,
        apiPort: 8728,
        username: connectionMode === "direct" ? String(formData.get("username") ?? "") : undefined,
        password: connectionMode === "direct" ? String(formData.get("password") ?? "") : undefined,
        connectionMode,
      }),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setError("Connexion au routeur impossible. Vérifiez les identifiants.");
      return;
    }

    const body: unknown = await response.json();
    const routerData =
      typeof body === "object" && body !== null && "router" in body
        ? (body as {
            router: { isOnline?: unknown; agentToken?: unknown };
          }).router
        : null;

    const isOnline = typeof routerData?.isOnline === "boolean" ? routerData.isOnline : true;
    const agentToken =
      typeof body === "object" && body !== null && "agentToken" in body
        ? (body as { agentToken: unknown }).agentToken
        : null;

    if (typeof agentToken === "string") {
      // NOTE: ce jeton n'est affiché qu'une seule fois — on ne le
      // redemande jamais au serveur ensuite (rules.md #9). En mode "edit",
      // ça régénère aussi un nouveau jeton et invalide l'ancien.
      setIssuedAgentToken(agentToken);
      return;
    }
    if (!isOnline) {
      setOfflineWarning(true);
    }

    router.refresh();
    onSuccess?.();
  }

  if (issuedAgentToken !== null) {
    return (
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
        <p className="font-semibold text-amber-800">
          Routeur {mode === "edit" ? "mis à jour" : "enregistré"} en mode agent — copie ce jeton
          maintenant
        </p>
        <p className="mt-1 text-amber-700">
          {mode === "edit" && "L'ancien jeton ne fonctionne plus. "}
          Il ne sera plus jamais réaffiché. Colle-le dans la configuration de l&apos;agent local
          (voir le dossier <code>/agent</code> du projet) avec l&apos;identifiant de ce routeur.
        </p>
        <code className="mt-3 block break-all rounded bg-white px-3 py-2 font-mono text-xs">
          {issuedAgentToken}
        </code>
        <button
          type="button"
          onClick={() => {
            router.refresh();
            onSuccess?.();
          }}
          className="mt-3 text-sm font-medium text-brand hover:underline"
        >
          C&apos;est noté
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="connectionMode" className="text-sm font-medium text-slate-700">
          Mode de connexion
        </label>
        <select
          id="connectionMode"
          name="connectionMode"
          className="rounded-lg border border-slate-300 px-3 py-2"
          value={connectionMode}
          onChange={(event) => setConnectionMode(event.target.value === "agent" ? "agent" : "direct")}
        >
          <option value="direct">IP publique directe</option>
          <option value="agent">Agent local (pas d&apos;IP publique — cas le plus courant)</option>
        </select>
      </div>

      {connectionMode === "direct" ? (
        <>
          <FormField label="IP publique du routeur" name="host" placeholder="192.168.88.1" />
          <FormField label="Nom d'utilisateur RouterOS" name="username" />
          <FormField label="Mot de passe RouterOS" name="password" type="password" />
        </>
      ) : (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          Aucun identifiant à saisir ici : tu en auras besoin uniquement dans la configuration de
          l&apos;agent local, installé directement chez toi ou l&apos;exploitant (voir le dossier{" "}
          <code>/agent</code> du projet). Un jeton de connexion te sera donné à l&apos;étape
          suivante{mode === "edit" ? " (l'ancien sera invalidé)" : ""}.
        </p>
      )}

      {error !== null && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {offlineWarning && (
        <p role="alert" className="text-sm text-amber-600">
          Routeur enregistré, mais injoignable pour l&apos;instant — vérifie l&apos;IP, le port
          8728, et que l&apos;API RouterOS est activée sur le routeur.
        </p>
      )}
      <button
        type="submit"
        disabled={isSubmitting}
        className="self-start rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {isSubmitting
          ? "Connexion..."
          : mode === "edit"
            ? "Enregistrer les modifications"
            : "Connecter le routeur"}
      </button>
    </form>
  );
}
