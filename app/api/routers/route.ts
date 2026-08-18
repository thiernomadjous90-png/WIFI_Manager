import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { encryptSecret } from "@/lib/crypto";
import { createRouterSchema } from "@/types/schemas";

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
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
  });
  if (!zone) {
    return NextResponse.json({ error: "Zone introuvable" }, { status: 404 });
  }

  const router = await db.mikrotikRouter.create({
    data: {
      zoneId: parsed.data.zoneId,
      host: parsed.data.host,
      apiPort: parsed.data.apiPort,
      username: parsed.data.username,
      encryptedPassword: encryptSecret(parsed.data.password),
      connectionMode: parsed.data.connectionMode,
    },
  });

  // NOTE: on ne renvoie jamais encryptedPassword dans la réponse API.
  return NextResponse.json(
    {
      router: {
        id: router.id,
        zoneId: router.zoneId,
        host: router.host,
        connectionMode: router.connectionMode,
      },
    },
    { status: 201 },
  );
}
