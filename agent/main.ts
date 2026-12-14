// Agent local WiFi Manager — à faire tourner en continu sur une machine du
// même réseau local que le routeur MikroTik (PC du cybercafé, mini-PC,
// Raspberry Pi…). Il interroge la plateforme, exécute les commandes reçues
// sur le routeur via l'API RouterOS, et renvoie leur résultat.
//
// NOTE: c'est l'agent qui initie toutes les connexions (sortantes, en HTTPS)
// : le routeur n'a besoin ni d'IP publique ni de redirection de port, ce qui
// correspond au cas le plus courant chez les exploitants (PRD.md §6).
//
// Usage : npm run agent            (boucle continue)
//         npm run agent -- --check (vérifie la configuration puis s'arrête)

import { AGENT_POLL_INTERVAL_MS, nextPollDelayMs, truncateReason } from "@/lib/agent-protocol";
import { pingRouterosRouter } from "@/services/mikrotik/routeros-hotspot";
import type { AgentCommand } from "@/types/agent-protocol";
import { loadAgentConfig, type AgentConfig } from "./config";
import { executeCommand } from "./execute-command";
import { pollServer, sendCommandResult } from "./server-api";

const RESULT_SEND_ATTEMPTS = 3;

function log(message: string): void {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function main(): Promise<void> {
  const loaded = loadAgentConfig(process.env);
  if (!loaded.ok) {
    console.error("Configuration invalide (voir agent/.env.example) :");
    loaded.errors.forEach((error) => console.error(`  - ${error}`));
    process.exit(1);
  }
  const { config } = loaded;

  if (process.argv.includes("--check")) {
    process.exit((await checkSetup(config)) ? 0 : 1);
  }

  log(`Agent démarré pour le routeur ${config.routerId} (RouterOS ${config.routeros.host}).`);
  await runLoop(config);
}

async function runLoop(config: AgentConfig): Promise<void> {
  let consecutiveFailures = 0;
  let intervalMs = AGENT_POLL_INTERVAL_MS;

  for (;;) {
    const poll = await pollServer(config);

    if (poll.ok) {
      if (consecutiveFailures > 0) log("Connexion à la plateforme rétablie.");
      consecutiveFailures = 0;
      intervalMs = poll.value.pollIntervalMs;
      for (const command of poll.value.commands) {
        await handleCommand(config, command);
      }
    } else {
      consecutiveFailures += 1;
      log(`Échec du polling : ${poll.reason}`);
      if (poll.unauthorized) {
        log("Jeton refusé : il a peut-être été régénéré depuis le dashboard. Mets à jour AGENT_TOKEN.");
      }
    }

    await sleep(nextPollDelayMs(consecutiveFailures, intervalMs));
  }
}

async function handleCommand(config: AgentConfig, command: AgentCommand): Promise<void> {
  log(`Commande ${command.type} (${command.id}) reçue.`);
  const result = await executeCommand(config.routeros, command);
  const safeResult = result.ok
    ? result
    : { ok: false as const, reason: truncateReason(result.reason) };
  log(safeResult.ok ? "  → succès" : `  → échec : ${safeResult.reason}`);

  // NOTE: si le résultat ne peut pas être transmis, la commande reste
  // "distribuée" côté serveur et sera renvoyée plus tard — sans risque,
  // la création d'un utilisateur déjà présent étant traitée comme un succès.
  for (let attempt = 1; attempt <= RESULT_SEND_ATTEMPTS; attempt += 1) {
    const sent = await sendCommandResult(config, command.id, safeResult);
    if (sent.ok) return;
    log(`  Envoi du résultat impossible (${sent.reason}), tentative ${attempt}/${RESULT_SEND_ATTEMPTS}.`);
    await sleep(1_000 * attempt);
  }
}

async function checkSetup(config: AgentConfig): Promise<boolean> {
  const routerOk = await pingRouterosRouter(config.routeros);
  log(routerOk
    ? `✓ Routeur ${config.routeros.host}:${config.routeros.apiPort} joignable, identifiants acceptés.`
    : `✗ Routeur ${config.routeros.host}:${config.routeros.apiPort} injoignable ou identifiants refusés (API RouterOS activée ?).`);

  // NOTE: polling "à blanc" — il valide le jeton sans réserver de commandes,
  // qui resteraient sinon bloquées jusqu'à leur redistribution.
  const poll = await pollServer(config, { dryRun: true });
  log(poll.ok
    ? `✓ Plateforme ${config.serverUrl} joignable, jeton accepté.`
    : `✗ Plateforme : ${poll.reason}${poll.unauthorized ? " (identifiant de routeur ou jeton incorrect)" : ""}.`);

  return routerOk && poll.ok;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

process.on("SIGINT", () => {
  log("Arrêt de l'agent.");
  process.exit(0);
});

void main();
