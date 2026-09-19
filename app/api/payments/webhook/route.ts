import { NextResponse } from "next/server";
import { CinetpayAggregator } from "@/services/payment/cinetpay";
import { dispatchPaymentConfirmation } from "@/features/payments/dispatchConfirmation";

// NOTE: URL notify_url dédiée à CinetPay (voir services/payment/cinetpay.ts).
// On lit le body brut car CinetPay poste en
// application/x-www-form-urlencoded, pas en JSON. La vérification
// d'authenticité et le rappel à l'API de vérification CinetPay sont
// entièrement délégués à confirmPayment().
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();
  const aggregator = new CinetpayAggregator();
  const confirmation = await aggregator.confirmPayment(rawBody, request.headers);
  return dispatchPaymentConfirmation(confirmation);
}
