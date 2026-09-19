import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { createZoneSchema } from "@/types/schemas";

export async function GET(): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const zones = await db.zone.findMany({
    where: { operatorId: session.operatorId },
    include: { router: true, forfaits: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ zones });
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // NOTE: même vérification que côté page (rules.md #9, défense en
  // profondeur) — un exploitant bloqué ne doit pas pouvoir contourner le
  // blocage en appelant directement l'API plutôt que l'interface.
  if (await isSubscriptionBlocked(session.operatorId)) {
    return NextResponse.json(
      { error: "Abonnement expiré ou annulé. Renouvelle-le pour continuer." },
      { status: 402 },
    );
  }

  const body: unknown = await request.json();
  const parsed = createZoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const zone = await db.zone.create({
    data: {
      name: parsed.data.name,
      address: parsed.data.address,
      operatorId: session.operatorId,
    },
  });

  return NextResponse.json({ zone }, { status: 201 });
}
