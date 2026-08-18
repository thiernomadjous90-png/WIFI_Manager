import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// NOTE: session basée sur un JWT signé stocké dans un cookie httpOnly —
// suffisant pour le MVP mono-rôle "exploitant". Une gestion de rôles
// multi-utilisateurs par tenant (Phase 2 du PRD) nécessitera d'étendre
// le payload avec des scopes/permissions.

export type SessionPayload = {
  readonly operatorId: string;
  readonly email: string;
};

const COOKIE_NAME = "wifi_manager_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 jours

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET manquante ou trop courte. Voir .env.example.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(): void {
  cookies().delete(COOKIE_NAME);
}

/**
 * Lit et vérifie la session courante depuis le cookie.
 * Retourne `null` si absente ou invalide plutôt que de lever une exception :
 * l'appelant décide comment réagir (redirection, 401, etc.).
 */
export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const operatorId = payload.operatorId;
    const email = payload.email;
    if (typeof operatorId !== "string" || typeof email !== "string") {
      return null;
    }
    return { operatorId, email };
  } catch {
    return null;
  }
}
