import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isSubscriptionBlocked } from "@/lib/subscription-guard";
import { updateForfaitSchema } from "@/types/schemas";

type RouteParams = { readonly params: { readonly forfaitId: string } };

// NOTE: on ne permet QUE de changer isActive ici, volontairement — modifier
// le prix ou la durée d'un forfait déjà vendu changerait rétroactivement le
// sens des tickets déjà émis avec ces valeurs (rules.md #8, ne pas deviner
// silencieusement un comportement métier ambigu). Un exploitant qui veut
// un nouveau tarif doit créer un nouveau forfait et désactiver l'ancien.
export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // NOTE: même vérification que les autres routes de gestion (rules.md #9,
  // défense en profondeur) — cohérent avec la décision "blocage complet".
  if (await isSubscriptionBlocked(session.operatorId)) {
    return NextResponse.json(
      { error: "Abonnement expiré ou annulé. Renouvelle-le pour continuer." },
      { status: 402 },
    );
  }

  const body: unknown = await request.json();
  const parsed = updateForfaitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const forfait = await db.forfait.findUnique({
    where: { id: params.forfaitId },
    include: { zone: true },
  });
  if (!forfait || forfait.zone.operatorId !== session.operatorId) {
    return NextResponse.json({ error: "Forfait introuvable" }, { status: 404 });
  }

  const updated = await db.forfait.update({
    where: { id: params.forfaitId },
    data: { isActive: parsed.data.isActive },
  });

  return NextResponse.json({ forfait: { id: updated.id, isActive: updated.isActive } });
}
