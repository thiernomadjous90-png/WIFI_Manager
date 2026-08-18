import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSessionCookie } from "@/lib/session";
import { loginSchema } from "@/types/schemas";

export async function POST(request: Request): Promise<NextResponse> {
  const body: unknown = await request.json();
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const operator = await db.operator.findUnique({ where: { email } });

  // NOTE: message d'erreur volontairement identique dans les deux cas
  // (email inconnu ou mot de passe faux) pour ne pas révéler si un email
  // existe déjà dans la base (bonne pratique de sécurité basique).
  if (!operator) {
    return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
  }

  const passwordMatches = await bcrypt.compare(password, operator.passwordHash);
  if (!passwordMatches) {
    return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
  }

  await createSessionCookie({ operatorId: operator.id, email: operator.email });

  return NextResponse.json({ id: operator.id, email: operator.email });
}
