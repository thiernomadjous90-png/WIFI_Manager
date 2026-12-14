import crypto from "node:crypto";

// NOTE: le jeton d'agent suit le même traitement que les autres secrets
// (chiffré au repos via lib/crypto.ts) — ce fichier ne contient que la
// génération, qui doit rester longue et imprévisible (rules.md #9).

export function generateAgentToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Compare le jeton présenté par l'agent au jeton attendu.
 * NOTE: comparaison à temps constant (timingSafeEqual) sur des empreintes
 * SHA-256 de longueur fixe — une comparaison `===` laisserait fuiter, par la
 * durée de la réponse, le nombre de caractères corrects.
 */
export function agentTokensMatch(provided: string, expected: string): boolean {
  const digest = (value: string): Buffer => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(digest(provided), digest(expected));
}
