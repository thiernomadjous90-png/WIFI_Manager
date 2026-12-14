// Configuration de l'agent local, lue depuis les variables d'environnement
// (fichier agent/.env, jamais commité — voir agent/.env.example).

import { z } from "zod";
import type { RouterosConnection } from "@/services/mikrotik/routeros-hotspot";

/** Variable obligatoire : même message qu'elle soit absente ou vide. */
const required = (message: string) => z.string({ required_error: message }).min(1, message);

const envSchema = z.object({
  WIFI_MANAGER_URL: required("WIFI_MANAGER_URL manquant").url(
    "WIFI_MANAGER_URL doit être une URL (ex: https://app.exemple.com)",
  ),
  AGENT_ROUTER_ID: required("AGENT_ROUTER_ID manquant (affiché dans le dashboard)"),
  AGENT_TOKEN: required("AGENT_TOKEN manquant").min(
    32,
    "AGENT_TOKEN incomplet (copie-le en entier depuis le dashboard)",
  ),
  ROUTEROS_HOST: z.string().min(1).default("192.168.88.1"),
  ROUTEROS_PORT: z.coerce.number().int().positive().default(8728),
  ROUTEROS_USER: required("ROUTEROS_USER manquant"),
  ROUTEROS_PASSWORD: required("ROUTEROS_PASSWORD manquant"),
});

export type AgentConfig = {
  readonly serverUrl: string;
  readonly routerId: string;
  readonly token: string;
  readonly routeros: RouterosConnection;
};

export type ConfigResult =
  | { readonly ok: true; readonly config: AgentConfig }
  | { readonly ok: false; readonly errors: readonly string[] };

export function loadAgentConfig(env: NodeJS.ProcessEnv): ConfigResult {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    };
  }

  const values = parsed.data;
  return {
    ok: true,
    config: {
      // NOTE: on retire un éventuel "/" final pour construire les URL d'API
      // sans double barre oblique.
      serverUrl: values.WIFI_MANAGER_URL.replace(/\/+$/, ""),
      routerId: values.AGENT_ROUTER_ID,
      token: values.AGENT_TOKEN,
      routeros: {
        host: values.ROUTEROS_HOST,
        apiPort: values.ROUTEROS_PORT,
        username: values.ROUTEROS_USER,
        password: values.ROUTEROS_PASSWORD,
      },
    },
  };
}
