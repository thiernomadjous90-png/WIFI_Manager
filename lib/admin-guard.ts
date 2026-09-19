import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

export type AdminOperator = {
  readonly id: string;
  readonly email: string;
  readonly name: string;
};

/**
 * Vérifie que l'utilisateur connecté est bien administrateur de la
 * plateforme (isAdmin=true), sinon redirige. NOTE: on revérifie ce flag en
 * base à chaque appel plutôt que de le stocker dans le cookie de session —
 * une révocation de droits (isAdmin repassé à false) doit prendre effet
 * immédiatement, pas seulement à la prochaine reconnexion.
 */
export async function requireAdminOperator(): Promise<AdminOperator> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const operator = await db.operator.findUnique({
    where: { id: session.operatorId },
    select: { id: true, email: true, name: true, isAdmin: true },
  });

  if (!operator || !operator.isAdmin) {
    // NOTE: on redirige vers le dashboard normal plutôt que d'afficher une
    // erreur explicite "accès admin refusé" — ne pas confirmer à un
    // exploitant curieux que cette zone existe et qu'il lui manque juste
    // un droit (rules.md #9, minimiser l'information exposée).
    redirect("/dashboard");
  }

  return { id: operator.id, email: operator.email, name: operator.name };
}
