// NOTE: interface indépendante du fournisseur réel. Depuis l'intégration
// CinetPay, la confirmation d'un paiement ne se limite plus à comparer une
// signature : CinetPay déconseille explicitement de faire confiance au
// contenu brut du webhook et impose de rappeler leur API de vérification
// pour obtenir le statut définitif (voir services/payment/cinetpay.ts).
// L'interface reflète donc ce modèle "notification → re-vérification",
// qui s'applique aussi bien à CinetPay qu'à PawaPay/Kkiapay le cas échéant.

import { CinetpayAggregator } from "./cinetpay";
import { OrangeMoneyAggregator } from "./orange-money";

export type InitiatePaymentInput = {
  readonly reference: string;
  readonly amountGnf: number;
  readonly buyerPhone: string;
  readonly provider: "orange_money" | "mtn_momo";
};

export type InitiatePaymentResult =
  | {
      readonly ok: true;
      readonly checkoutUrl: string;
      // NOTE: certains agrégateurs (Orange Money direct) exigent de
      // représenter ce jeton lors de la vérification ultérieure du
      // paiement — CinetPay n'en a pas besoin, ce champ reste alors absent.
      // Le champ est persisté par l'appelant (route d'achat/checkout) sur
      // le Ticket/SubscriptionInvoice concerné.
      readonly providerPaymentToken?: string;
    }
  | { readonly ok: false; readonly reason: string };

export type ConfirmPaymentResult =
  | { readonly ok: true; readonly reference: string; readonly status: "success" | "failed" | "pending" }
  | { readonly ok: false; readonly reason: string };

export interface PaymentAggregator {
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  /**
   * Traite une notification entrante brute (body + headers) : vérifie son
   * authenticité puis interroge, si besoin, l'API de vérification de
   * l'agrégateur pour obtenir le statut définitif du paiement.
   */
  confirmPayment(rawBody: string, headers: Headers): Promise<ConfirmPaymentResult>;
}

/**
 * Implémentation MOCK — simule un paiement toujours accepté, pour permettre
 * de développer et tester le flux d'achat de bout en bout sans compte
 * marchand réel. Utilisée tant que PAYMENT_PROVIDER n'est pas défini à
 * "cinetpay" dans les variables d'environnement.
 */
export class MockPaymentAggregator implements PaymentAggregator {
  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    if (input.amountGnf <= 0) {
      return { ok: false, reason: "Montant invalide" };
    }
    return {
      ok: true,
      checkoutUrl: `/portal/mock-checkout?reference=${encodeURIComponent(input.reference)}`,
    };
  }

  async confirmPayment(rawBody: string): Promise<ConfirmPaymentResult> {
    const parsed: unknown = JSON.parse(rawBody);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("reference" in parsed) ||
      !("status" in parsed)
    ) {
      return { ok: false, reason: "Payload de notification invalide" };
    }
    const { reference, status } = parsed as { reference: unknown; status: unknown };
    if (typeof reference !== "string" || (status !== "success" && status !== "failed")) {
      return { ok: false, reason: "Payload de notification invalide" };
    }
    return { ok: true, reference, status };
  }
}

export function getPaymentAggregator(
  provider: InitiatePaymentInput["provider"],
): PaymentAggregator {
  // NOTE: point d'extension unique — bascule vers le(s) vrai(s) agrégateur(s)
  // dès que PAYMENT_PROVIDER=cinetpay et les clés API sont configurées, sans
  // toucher au reste du code applicatif.
  if (process.env.PAYMENT_PROVIDER !== "cinetpay") {
    return new MockPaymentAggregator();
  }

  // NOTE: intégration Orange Money directe (API officielle Orange
  // Developer), activée séparément par ORANGE_MONEY_DIRECT=true une fois les
  // identifiants obtenus (voir .env.example) — évite la commission CinetPay
  // sur la part Orange Money des paiements. MTN MoMo continue de passer par
  // CinetPay dans tous les cas (pas d'intégration directe pour l'instant).
  if (provider === "orange_money" && process.env.ORANGE_MONEY_DIRECT === "true") {
    return new OrangeMoneyAggregator();
  }
  return new CinetpayAggregator();
}
