import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { applyRouterConnection } from "@/features/mikrotik/connectRouter";
import { createRouterSchema } from "@/types/schemas";

type RouteParams = { readonly params: { readonly routerId: string } };

/**
 * Vérifie que le routeur appartient bien à une zone de l'exploitant
 * connecté, et retourne son zoneId si oui. NOTE: centralisé ici car PATCH
 * et DELETE ont exactement la même exigence d'appartenance (rules.md #9).
 */
async function findOwnedRouterZoneId(
  routerId: string,
  operatorId: string,
): Promise<string | null> {
  const router = await db.mikrotikRouter.findUnique({
    where: { id: routerId },
    include: { zone: true },
  });
  if (!router || router.zone.operatorId !== operatorId) return null;
  return router.zoneId;
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // NOTE: même vérification que sur POST /api/routers (rules.md #9, défense
  // en profondeur) — cohérent avec la décision "blocage complet du
  // dashboard" tant que l'abonnement n'est pas régularisé.
  if (await isSubscriptionBlocked(session.operatorId)) {
    return NextResponse.json(
      { error: "Abonnement expiré ou annulé. Renouvelle-le pour continuer." },
      { status: 402 },
    );
  }

  const zoneId = await findOwnedRouterZoneId(params.routerId, session.operatorId);
  if (!zoneId) {
    return NextResponse.json({ error: "Routeur introuvable" }, { status: 404 });
  }

  const body: unknown = await request.json();
  const parsed = createRouterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const outcome = await applyRouterConnection(params.routerId, zoneId, parsed.data);
  return NextResponse.json(outcome);
}

export async function DELETE(_request: Request, { params }: RouteParams): Promise<NextResponse> {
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

  const zoneId = await findOwnedRouterZoneId(params.routerId, session.operatorId);
  if (!zoneId) {
    return NextResponse.json({ error: "Routeur introuvable" }, { status: 404 });
  }

  // NOTE: grâce à onDelete: Cascade sur RouterCommand (prisma/schema.prisma),
  // l'historique de commandes en attente ne bloque pas cette suppression.
  await db.mikrotikRouter.delete({ where: { id: params.routerId } });

  return NextResponse.json({ ok: true });
}
