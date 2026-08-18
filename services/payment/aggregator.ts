// NOTE: interface indépendante du fournisseur réel (CinetPay / PawaPay /
// Kkiapay — décision produit encore ouverte, voir PRD.md §9). Chaque
// agrégateur a son propre format d'API et de webhook ; l'adaptateur concret
// devra normaliser sa réponse vers ces types, sans changer les appelants.

export type InitiatePaymentInput = {
  readonly reference: string;
  readonly amountGnf: number;
  readonly buyerPhone: string;
  readonly provider: "orange_money" | "mtn_momo";
};

export type InitiatePaymentResult =
  | { readonly ok: true; readonly checkoutUrl: string }
  | { readonly ok: false; readonly reason: string };

export interface PaymentAggregator {
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  /**
   * Vérifie la signature d'un webhook entrant avant tout traitement.
   * NOTE: ne jamais traiter un webhook non vérifié (rules.md #9).
   */
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}

/**
 * Implémentation MOCK — simule un paiement toujours accepté, pour permettre
 * de développer et tester le flux d'achat de bout en bout sans compte
 * marchand réel (l'obtention d'un accès agrégateur peut prendre du temps,
 * voir PRD.md §11 "Risques").
 *
 * TODO (bloquant avant mise en production) : remplacer par le SDK/API réel
 * de l'agrégateur choisi, avec vérification de signature effective.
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

  verifyWebhookSignature(_rawBody: string, signature: string): boolean {
    // NOTE: en mock, on accepte uniquement un secret de test connu, pour
    // éviter que quelqu'un s'habitue par erreur à une vérification laxiste.
    return signature === process.env.MOCK_WEBHOOK_SECRET;
  }
}

export function getPaymentAggregator(): PaymentAggregator {
  return new MockPaymentAggregator();
}
