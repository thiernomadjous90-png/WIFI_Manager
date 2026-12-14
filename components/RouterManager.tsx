"use client";

import type { ReactElement } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConnectRouterForm } from "@/components/ConnectRouterForm";

type RouterInfo = {
  readonly id: string;
  readonly isOnline: boolean;
  readonly connectionMode: string;
  readonly host: string | null;
  readonly lastSeenLabel: string | null;
};

type RouterManagerProps = {
  readonly zoneId: string;
  readonly router: RouterInfo | null;
};

export function RouterManager({ zoneId, router: existingRouter }: RouterManagerProps): ReactElement {
  const nextRouter = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (existingRouter === null) {
    return <ConnectRouterForm zoneId={zoneId} mode="create" />;
  }

  const routerId = existingRouter.id;

  if (isEditing) {
    return (
      <div>
        <ConnectRouterForm
          zoneId={zoneId}
          mode="edit"
          routerId={routerId}
          initialConnectionMode={existingRouter.connectionMode === "agent" ? "agent" : "direct"}
          onSuccess={() => setIsEditing(false)}
        />
        <button
          type="button"
          onClick={() => setIsEditing(false)}
          className="mt-2 text-sm text-slate-500 hover:underline"
        >
          Annuler
        </button>
      </div>
    );
  }

  async function handleDelete(): Promise<void> {
    // NOTE: window.confirm reste le moyen le plus simple d'éviter une
    // suppression accidentelle sans construire une vraie modale pour un
    // geste aussi rare — acceptable ici, pas pour une action fréquente.
    const confirmed = window.confirm(
      "Supprimer ce routeur ? Il faudra le reconnecter avant de pouvoir vendre à nouveau sur cette zone.",
    );
    if (!confirmed) return;

    setIsDeleting(true);
    setDeleteError(null);

    const response = await fetch(`/api/routers/${routerId}`, { method: "DELETE" });

    setIsDeleting(false);

    if (!response.ok) {
      setDeleteError("Suppression impossible, réessaie.");
      return;
    }

    nextRouter.refresh();
  }

  return (
    <div className="text-sm">
      <p className={existingRouter.isOnline ? "text-green-700" : "text-amber-600"}>
        {existingRouter.isOnline ? "En ligne" : "Hors ligne"} — mode{" "}
        {existingRouter.connectionMode === "agent"
          ? "agent local"
          : `IP directe (${existingRouter.host})`}
      </p>
      {existingRouter.connectionMode === "agent" && (
        <p className="mt-1 text-slate-500">
          Identifiant du routeur pour l&apos;agent :{" "}
          <code className="break-all font-mono text-xs">{routerId}</code>
          {existingRouter.lastSeenLabel !== null &&
            ` — dernier contact de l'agent : ${existingRouter.lastSeenLabel}`}
        </p>
      )}
      {!existingRouter.isOnline &&
        (existingRouter.connectionMode === "agent" ? (
          <p className="mt-1 text-slate-500">
            Les ventes échoueront tant que l&apos;agent local ne tourne pas. Vérifie que la machine
            qui l&apos;héberge est allumée et connectée à internet, puis lance{" "}
            <code>npm run agent -- --check</code> pour diagnostiquer. Jeton perdu ? Modifie la
            configuration pour en générer un nouveau.
          </p>
        ) : (
          <p className="mt-1 text-slate-500">
            Les ventes échoueront tant que le routeur n&apos;est pas joignable. Vérifie sa connexion
            internet et que l&apos;API RouterOS (port 8728) est activée, ou corrige la configuration
            ci-dessous.
          </p>
        ))}

      <div className="mt-3 flex gap-4">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="text-sm font-medium text-brand hover:underline"
        >
          Modifier la configuration
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isDeleting}
          className="text-sm font-medium text-red-600 hover:underline disabled:opacity-60"
        >
          {isDeleting ? "Suppression..." : "Supprimer le routeur"}
        </button>
      </div>

      {deleteError !== null && (
        <p role="alert" className="mt-2 text-red-600">
          {deleteError}
        </p>
      )}
    </div>
  );
}
