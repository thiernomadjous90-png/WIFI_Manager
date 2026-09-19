import crypto from "node:crypto";

// NOTE: le jeton d'agent suit le même traitement que les autres secrets
// (chiffré au repos via lib/crypto.ts) — ce fichier ne contient que la
// génération, qui doit rester longue et imprévisible (rules.md #9).

export function generateAgentToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
