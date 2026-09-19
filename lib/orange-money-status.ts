// NOTE: fonction pure (rules.md #2) — voir services/payment/orange-money.ts
// pour l'appel réseau qui produit ce statut brut.

/**
 * Traduit le statut renvoyé par l'API "transaction status" d'Orange Money
 * vers notre modèle interne à 3 états. Valeurs possibles côté Orange :
 * INITIATED, PENDING, EXPIRED, SUCCESS, FAILED (voir doc Orange Developer
 * "Orange Money Web Payment / M Payment").
 */
export function mapOrangeMoneyStatus(status: string): "success" | "failed" | "pending" {
  if (status === "SUCCESS") return "success";
  if (status === "INITIATED" || status === "PENDING") return "pending";
  return "failed";
}
