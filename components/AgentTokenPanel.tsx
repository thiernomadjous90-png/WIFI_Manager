import type { ReactElement } from "react";

type AgentTokenPanelProps = {
  readonly routerId: string;
  readonly token: string;
  readonly isUpdate: boolean;
  readonly onAcknowledge: () => void;
};

/**
 * Affiche, une seule fois, ce dont l'agent local a besoin pour se connecter.
 * NOTE: le jeton n'est jamais redemandé au serveur ensuite (rules.md #9) —
 * d'où le bloc prêt à coller dans agent/.env, pour limiter les erreurs de
 * recopie par un exploitant peu technique.
 */
export function AgentTokenPanel({
  routerId,
  token,
  isUpdate,
  onAcknowledge,
}: AgentTokenPanelProps): ReactElement {
  const envBlock = `AGENT_ROUTER_ID="${routerId}"\nAGENT_TOKEN="${token}"`;

  return (
    <section
      aria-labelledby="agent-token-title"
      className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm"
    >
      <h3 id="agent-token-title" className="font-semibold text-amber-800">
        Routeur {isUpdate ? "mis à jour" : "enregistré"} en mode agent — copie ces informations
        maintenant
      </h3>
      <p className="mt-1 text-amber-700">
        {isUpdate && "L'ancien jeton ne fonctionne plus. "}
        Le jeton ne sera plus jamais réaffiché. Colle ces deux lignes dans le fichier{" "}
        <code>agent/.env</code> de l&apos;agent local, puis lance{" "}
        <code>npm run agent -- --check</code> pour vérifier la connexion.
      </p>
      <pre className="mt-3 overflow-x-auto rounded bg-white px-3 py-2 font-mono text-xs">
        {envBlock}
      </pre>
      <button
        type="button"
        onClick={onAcknowledge}
        className="mt-3 text-sm font-medium text-brand hover:underline"
      >
        C&apos;est noté
      </button>
    </section>
  );
}
