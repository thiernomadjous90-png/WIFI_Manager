import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSessionCookie } from "@/lib/session";
import { registerOperatorSchema } from "@/types/schemas";

export async function POST(request: Request): Promise<NextResponse> {
  const body: unknown = await request.json();
  const parsed = registerOperatorSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, email, password } = parsed.data;

  const existing = await db.operator.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const operator = await db.operator.create({
    data: {
      name,
      email,
      passwordHash,
      subscription: {
        create: {
          plan: "STARTER",
          status: "TRIALING",
          // NOTE: essai gratuit de 14 jours par défaut à l'inscription.
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  await createSessionCookie({ operatorId: operator.id, email: operator.email });

  return NextResponse.json({ id: operator.id, email: operator.email }, { status: 201 });
}
