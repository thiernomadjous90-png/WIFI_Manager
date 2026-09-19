import crypto from "node:crypto";

// NOTE: fonctions pures (rules.md #2) — aucune I/O, donc testables sans mock
// réseau. La logique effectuant de vraies requêtes HTTP reste dans
// services/payment/cinetpay.ts.

/**
 * CinetPay signe sa notification avec un HMAC-SHA256 calculé sur la
 * concaténation de ces champs précis, dans cet ordre exact (imposé par leur
 * documentation — voir https://docs.cinetpay.com/api/1.0-fr/checkout/hmac).
 * On ne peut pas changer cet ordre : il doit correspondre exactement à ce
 * que CinetPay utilise de son côté pour calculer le token reçu.
 */
export const CINETPAY_HMAC_FIELD_ORDER = [
  "cpm_site_id",
  "cpm_trans_id",
  "cpm_trans_date",
  "cpm_amount",
  "cpm_currency",
  "signature",
  "payment_method",
  "cel_phone_num",
  "cpm_phone_prefixe",
  "cpm_language",
  "cpm_version",
  "cpm_payment_config",
  "cpm_page_action",
  "cpm_custom",
  "cpm_designation",
  "cpm_error_message",
] as const;

/**
 * Calcule le HMAC attendu à partir des champs postés par CinetPay et de la
 * clé secrète du compte marchand.
 * NOTE: on utilise "" pour tout champ absent plutôt que d'échouer, car
 * CinetPay peut omettre certains champs selon le moyen de paiement utilisé —
 * reproduire fidèlement leur comportement de concaténation.
 */
export function computeCinetpayHmac(
  fields: Readonly<Partial<Record<(typeof CINETPAY_HMAC_FIELD_ORDER)[number], string>>>,
  secretKey: string,
): string {
  const concatenated = CINETPAY_HMAC_FIELD_ORDER.map((key) => fields[key] ?? "").join("");
  return crypto.createHmac("sha256", secretKey).update(concatenated).digest("hex");
}

/** Comparaison en temps constant pour éviter les attaques par timing. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, "hex");
  const bufferB = Buffer.from(b, "hex");
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * Traduit le statut renvoyé par l'API de vérification CinetPay
 * (/v2/payment/check) vers notre modèle interne à 3 états.
 * NOTE: "WAITING_FOR_CUSTOMER" existe pour certains opérateurs — le client
 * n'a pas encore validé sur son téléphone, ce n'est ni un succès ni un échec
 * définitif (voir doc "Préparez une page de notification").
 */
export function mapCinetpayStatus(status: string): "success" | "failed" | "pending" {
  if (status === "ACCEPTED") return "success";
  if (status === "WAITING_FOR_CUSTOMER") return "pending";
  return "failed";
}
