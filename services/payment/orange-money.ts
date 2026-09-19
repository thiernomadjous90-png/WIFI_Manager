import { mapOrangeMoneyStatus } from "@/lib/orange-money-status";
import type {
  ConfirmPaymentResult,
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentAggregator,
} from "./aggregator";

// NOTE: import différé de la base de données dans confirmPayment() plutôt
// qu'un import statique en haut de fichier — même raison que dans
// services/mikrotik/routeros-client.ts : éviter de forcer le chargement du
// client Prisma dès qu'on importe ce fichier (ex: via aggregator.ts, chargé
// même en mode mock).

const TOKEN_URL = "https://api.orange.com/oauth/v3/token";

type OrangeMoneyConfig = {
  readonly authHeader: string;
  readonly merchantKey: string;
  readonly countryCode: string;
  readonly appBaseUrl: string;
};

function getConfig(): OrangeMoneyConfig {
  const authHeader = process.env.ORANGE_MONEY_AUTH_HEADER;
  const merchantKey = process.env.ORANGE_MONEY_MERCHANT_KEY;
  const countryCode = process.env.ORANGE_MONEY_COUNTRY_CODE;
  const appBaseUrl = process.env.APP_BASE_URL;

  if (!authHeader || !merchantKey || !countryCode || !appBaseUrl) {
    throw new Error(
      "Configuration Orange Money incomplète. Variables requises : " +
        "ORANGE_MONEY_AUTH_HEADER, ORANGE_MONEY_MERCHANT_KEY, ORANGE_MONEY_COUNTRY_CODE, " +
        "APP_BASE_URL. Voir .env.example.",
    );
  }
  return { authHeader, merchantKey, countryCode, appBaseUrl };
}

async function getAccessToken(config: OrangeMoneyConfig): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: config.authHeader,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const body = (await response.json()) as { access_token?: string };
  if (!body.access_token) {
    throw new Error("Impossible d'obtenir un token d'accès Orange Money (vérifier ORANGE_MONEY_AUTH_HEADER)");
  }
  return body.access_token;
}

type WebPaymentResponse = {
  readonly status?: number;
  readonly message?: string;
  readonly pay_token?: string;
  readonly payment_url?: string;
};

type TransactionStatusResponse = {
  readonly status?: string;
};

/**
 * Implémentation réelle de PaymentAggregator pour l'API officielle
 * "Orange Money Web Payment / M Payment" (https://developer.orange.com/apis/om-webpay),
 * en intégration directe (sans passer par CinetPay) — couvre uniquement
 * Orange Money, pas MTN MoMo.
 *
 * NOTE IMPORTANTE : le segment de pays dans l'URL (ORANGE_MONEY_COUNTRY_CODE)
 * n'a pas pu être confirmé avec certitude à 100% pour la Guinée à partir de
 * la documentation publique disponible — il doit être vérifié dans la
 * console developer.orange.com une fois l'application approuvée (visible
 * dans l'onglet "How to use" de l'API souscrite) avant le premier vrai
 * paiement. Ne pas déployer en production sans cette vérification.
 */
export class OrangeMoneyAggregator implements PaymentAggregator {
  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    try {
      const config = getConfig();
      const accessToken = await getAccessToken(config);

      const response = await fetch(
        `https://api.orange.com/orange-money-webpay/${config.countryCode}/v1/webpayment`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            merchant_key: config.merchantKey,
            currency: "GNF",
            order_id: input.reference,
            amount: input.amountGnf,
            return_url: `${config.appBaseUrl}/portal/payment-return?reference=${encodeURIComponent(input.reference)}`,
            cancel_url: `${config.appBaseUrl}/portal/payment-return?reference=${encodeURIComponent(input.reference)}`,
            notif_url: `${config.appBaseUrl}/api/payments/webhook/orange`,
            lang: "fr",
            reference: "WiFi Manager",
          }),
        },
      );

      const body = (await response.json()) as WebPaymentResponse;
      if (body.status !== 201 || !body.payment_url || !body.pay_token) {
        return {
          ok: false,
          reason: body.message ?? "Échec de l'initialisation du paiement Orange Money",
        };
      }

      return { ok: true, checkoutUrl: body.payment_url, providerPaymentToken: body.pay_token };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "Erreur Orange Money inconnue",
      };
    }
  }

  async confirmPayment(rawBody: string, _headers: Headers): Promise<ConfirmPaymentResult> {
    // NOTE: comme pour CinetPay, on ne fait jamais confiance seul au contenu
    // du webhook (aucun mécanisme de signature n'est documenté publiquement
    // pour cette API) — on rappelle systématiquement l'API "transaction
    // status" d'Orange pour obtenir le statut définitif avant tout
    // traitement (rules.md #9).
    let orderId: string | null = null;
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (typeof parsed === "object" && parsed !== null && "order_id" in parsed) {
        const value = (parsed as { order_id: unknown }).order_id;
        if (typeof value === "string") orderId = value;
      }
    } catch {
      // NOTE: si Orange poste finalement en form-encoded plutôt qu'en JSON,
      // on retente avec ce format avant d'abandonner.
      const fields = Object.fromEntries(new URLSearchParams(rawBody).entries());
      orderId = fields.order_id ?? null;
    }

    if (!orderId) {
      return { ok: false, reason: "order_id manquant dans la notification Orange Money" };
    }

    const { db } = await import("@/lib/db");
    const record =
      (await db.ticket.findUnique({ where: { paymentReference: orderId } })) ??
      (await db.subscriptionInvoice.findUnique({ where: { paymentReference: orderId } }));

    if (!record || !record.providerPaymentToken) {
      return { ok: false, reason: "Transaction Orange Money introuvable ou jeton manquant" };
    }

    try {
      const config = getConfig();
      const accessToken = await getAccessToken(config);
      const response = await fetch(
        `https://api.orange.com/orange-money-webpay/${config.countryCode}/v1/transactionstatus`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            order_id: orderId,
            amount: record.amountGnf,
            pay_token: record.providerPaymentToken,
          }),
        },
      );
      const body = (await response.json()) as TransactionStatusResponse;
      const status = mapOrangeMoneyStatus(body.status ?? "UNKNOWN");

      return { ok: true, reference: orderId, status };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "Erreur de vérification Orange Money",
      };
    }
  }
}
