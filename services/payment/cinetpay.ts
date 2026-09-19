import {
  CINETPAY_HMAC_FIELD_ORDER,
  computeCinetpayHmac,
  mapCinetpayStatus,
  timingSafeEqualHex,
} from "@/lib/payment-verification";
import type {
  ConfirmPaymentResult,
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentAggregator,
} from "./aggregator";

const CINETPAY_INIT_URL = "https://api-checkout.cinetpay.com/v2/payment";
const CINETPAY_VERIFY_URL = "https://api-checkout.cinetpay.com/v2/payment/check";

type CinetpayConfig = {
  readonly apiKey: string;
  readonly siteId: string;
  readonly secretKey: string;
  readonly appBaseUrl: string;
};

function getConfig(): CinetpayConfig {
  const apiKey = process.env.CINETPAY_API_KEY;
  const siteId = process.env.CINETPAY_SITE_ID;
  const secretKey = process.env.CINETPAY_SECRET_KEY;
  const appBaseUrl = process.env.APP_BASE_URL;

  if (!apiKey || !siteId || !secretKey || !appBaseUrl) {
    throw new Error(
      "Configuration CinetPay incomplète. Variables requises : CINETPAY_API_KEY, " +
        "CINETPAY_SITE_ID, CINETPAY_SECRET_KEY, APP_BASE_URL. Voir .env.example.",
    );
  }
  return { apiKey, siteId, secretKey, appBaseUrl };
}

type CinetpayInitResponse = {
  readonly code: string;
  readonly message: string;
  readonly data?: { readonly payment_url?: string };
};

type CinetpayVerifyResponse = {
  readonly code: string;
  readonly data?: { readonly status?: string };
};

/**
 * Implémentation réelle de PaymentAggregator pour CinetPay
 * (https://docs.cinetpay.com). Couvre Orange Money et MTN MoMo via le canal
 * MOBILE_MONEY, pour la Guinée (devise GNF).
 *
 * NOTE: CinetPay exige que amount soit un multiple de 5 (voir leur doc
 * d'initialisation) — nos prix en GNF (3000, 15000, 60000...) le respectent
 * naturellement tant que les exploitants configurent des forfaits ronds ;
 * on ne force pas l'arrondi ici pour ne pas modifier silencieusement un prix.
 */
export class CinetpayAggregator implements PaymentAggregator {
  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const config = getConfig();

    if (input.amountGnf % 5 !== 0) {
      return {
        ok: false,
        reason: "Le montant doit être un multiple de 5 GNF (contrainte CinetPay).",
      };
    }

    const response = await fetch(CINETPAY_INIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apikey: config.apiKey,
        site_id: config.siteId,
        transaction_id: input.reference,
        amount: input.amountGnf,
        currency: "GNF",
        description: "Achat de ticket WiFi",
        notify_url: `${config.appBaseUrl}/api/payments/webhook`,
        return_url: `${config.appBaseUrl}/portal/payment-return?reference=${encodeURIComponent(input.reference)}`,
        channels: "MOBILE_MONEY",
        customer_phone_number: input.buyerPhone,
      }),
    });

    const body = (await response.json()) as CinetpayInitResponse;

    if (body.code !== "201" || !body.data?.payment_url) {
      return { ok: false, reason: body.message || "Échec de l'initialisation du paiement" };
    }

    return { ok: true, checkoutUrl: body.data.payment_url };
  }

  async confirmPayment(rawBody: string, headers: Headers): Promise<ConfirmPaymentResult> {
    const config = getConfig();

    // NOTE: CinetPay poste sa notification en application/x-www-form-urlencoded
    // (voir leurs exemples PHP utilisant $_POST), pas en JSON.
    const fields = Object.fromEntries(new URLSearchParams(rawBody).entries());

    const transactionId = fields.cpm_trans_id;
    if (!transactionId) {
      return { ok: false, reason: "cpm_trans_id manquant dans la notification" };
    }

    // NOTE: vérification du HMAC quand CinetPay le fournit — une couche de
    // défense supplémentaire, mais on ne s'y fie jamais seul : l'appel de
    // vérification ci-dessous reste la source de vérité (recommandation
    // explicite de CinetPay, leur notify_url n'étant pas garantie fiable).
    const receivedToken = headers.get("x-token");
    if (receivedToken) {
      const expectedToken = computeCinetpayHmac(
        Object.fromEntries(
          CINETPAY_HMAC_FIELD_ORDER.map((key) => [key, fields[key]]),
        ) as Partial<Record<(typeof CINETPAY_HMAC_FIELD_ORDER)[number], string>>,
        config.secretKey,
      );
      if (!timingSafeEqualHex(receivedToken, expectedToken)) {
        return { ok: false, reason: "Signature HMAC invalide" };
      }
    }

    const verifyResponse = await fetch(CINETPAY_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apikey: config.apiKey,
        site_id: config.siteId,
        transaction_id: transactionId,
      }),
    });

    const verifyBody = (await verifyResponse.json()) as CinetpayVerifyResponse;
    const rawStatus = verifyBody.data?.status ?? "UNKNOWN";

    return {
      ok: true,
      reference: transactionId,
      status: mapCinetpayStatus(rawStatus),
    };
  }
}
