import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { createForfaitSchema } from "@/types/schemas";

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (await isSubscriptionBlocked(session.operatorId)) {
    return NextResponse.json(
      { error: "Abonnement expiré ou annulé. Renouvelle-le pour continuer." },
      { status: 402 },
    );
  }

  const body: unknown = await request.json();
  const parsed = createForfaitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const zone = await db.zone.findFirst({
    where: { id: parsed.data.zoneId, operatorId: session.operatorId },
  });
  if (!zone) {
    return NextResponse.json({ error: "Zone introuvable" }, { status: 404 });
  }

  const forfait = await db.forfait.create({
    data: {
      zoneId: parsed.data.zoneId,
      name: parsed.data.name,
      durationMinutes: parsed.data.durationMinutes,
      dataCapMb: parsed.data.dataCapMb,
      priceGnf: parsed.data.priceGnf,
    },
  });

  return NextResponse.json({ forfait }, { status: 201 });
}
