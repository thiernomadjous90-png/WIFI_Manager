import { NextResponse } from "next/server";
import { OrangeMoneyAggregator } from "@/services/payment/orange-money";
import { dispatchPaymentConfirmation } from "@/features/payments/dispatchConfirmation";

// NOTE: URL notif_url dédiée à Orange Money direct (voir
// services/payment/orange-money.ts) — une URL distincte de celle de
// CinetPay, pour ne jamais avoir à deviner quel agrégateur a posté une
// notification donnée.
export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();
  const aggregator = new OrangeMoneyAggregator();
  const confirmation = await aggregator.confirmPayment(rawBody, request.headers);
  return dispatchPaymentConfirmation(confirmation);
}
