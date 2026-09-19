import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { applyRouterConnection } from "@/features/mikrotik/connectRouter";
import { createRouterSchema } from "@/types/schemas";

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
  const parsed = createRouterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // NOTE: vérification d'appartenance du tenant (rules.md #9) — un
  // exploitant ne doit jamais pouvoir attacher un routeur à une zone
  // qui n'est pas la sienne.
  const zone = await db.zone.findFirst({
    where: { id: parsed.data.zoneId, operatorId: session.operatorId },
    include: { router: true },
  });
  if (!zone) {
    return NextResponse.json({ error: "Zone introuvable" }, { status: 404 });
  }
  if (zone.router !== null) {
    return NextResponse.json(
      { error: "Cette zone a déjà un routeur — utilise plutôt la modification." },
      { status: 409 },
    );
  }

  // NOTE: on crée d'abord un enregistrement minimal pour obtenir un id
  // stable, puis on délègue à applyRouterConnection (partagée avec la
  // modification) pour le reste — évite de dupliquer la logique de
  // chiffrement/test de connexion entre création et édition.
  const created = await db.mikrotikRouter.create({
    data: { zoneId: parsed.data.zoneId, connectionMode: parsed.data.connectionMode },
  });

  const outcome = await applyRouterConnection(created.id, parsed.data.zoneId, parsed.data);

  return NextResponse.json(outcome, { status: 201 });
}
