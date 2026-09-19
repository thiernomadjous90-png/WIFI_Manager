import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getPaymentAggregator } from "@/services/payment/aggregator";
import { makeSubscriptionReference } from "@/lib/payment-reference";
import { getPlanPriceGnf, isValidPlanId } from "@/lib/subscription-plans";
import { z } from "zod";

const checkoutSchema = z.object({
  plan: z.string(),
  // NOTE: optionnel dans le body — n'est utilisé que si l'exploitant n'a pas
  // encore de téléphone enregistré (voir logique plus bas). Une fois fourni,
  // on le persiste pour ne plus jamais le redemander aux prochains paiements.
  buyerPhone: z
    .string()
    .regex(/^\+?[0-9]{8,15}$/, "Numéro de téléphone invalide")
    .optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const body: unknown = await request.json();
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success || !isValidPlanId(parsed.data.plan)) {
    return NextResponse.json({ error: "Palier d'abonnement invalide" }, { status: 400 });
  }
  const plan = parsed.data.plan;

  const operator = await db.operator.findUnique({ where: { id: session.operatorId } });
  if (!operator) {
    return NextResponse.json({ error: "Exploitant introuvable" }, { status: 404 });
  }

  // NOTE: CinetPay a besoin d'un numéro Mobile Money pour initier le
  // paiement. On le demande une seule fois puis on le réutilise ensuite —
  // voir rules.md #8, on refuse d'envoyer un numéro vide plutôt que de
  // deviner silencieusement.
  const buyerPhone = operator.phone ?? parsed.data.buyerPhone;
  if (!buyerPhone) {
    return NextResponse.json(
      { error: "Numéro de téléphone requis pour payer l'abonnement", code: "PHONE_REQUIRED" },
      { status: 400 },
    );
  }
  if (!operator.phone) {
    await db.operator.update({ where: { id: operator.id }, data: { phone: buyerPhone } });
  }

  const amountGnf = getPlanPriceGnf(plan);
  const invoice = await db.subscriptionInvoice.create({
    data: {
      operatorId: operator.id,
      plan,
      amountGnf,
      paymentProvider: "orange_money",
      paymentReference: makeSubscriptionReference(crypto.randomUUID()),
      status: "PENDING",
    },
  });

  const aggregator = getPaymentAggregator("orange_money");
  const result = await aggregator.initiatePayment({
    reference: invoice.paymentReference,
    amountGnf,
    buyerPhone,
    provider: "orange_money",
  });

  if (!result.ok) {
    await db.subscriptionInvoice.update({ where: { id: invoice.id }, data: { status: "FAILED" } });
    return NextResponse.json({ error: result.reason }, { status: 502 });
  }

  if (result.providerPaymentToken) {
    await db.subscriptionInvoice.update({
      where: { id: invoice.id },
      data: { providerPaymentToken: result.providerPaymentToken },
    });
  }

  return NextResponse.json({ checkoutUrl: result.checkoutUrl });
}
