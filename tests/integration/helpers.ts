import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

/**
 * Vide toutes les tables entre deux tests, dans l'ordre inverse des
 * dépendances de clé étrangère — évite les tests qui se polluent
 * mutuellement (rules.md #5, chaque test doit être indépendant).
 */
export async function resetDatabase(): Promise<void> {
  await db.routerCommand.deleteMany();
  await db.ticket.deleteMany();
  await db.subscriptionInvoice.deleteMany();
  await db.forfait.deleteMany();
  await db.mikrotikRouter.deleteMany();
  await db.zone.deleteMany();
  await db.subscription.deleteMany();
  await db.operator.deleteMany();
}

type TestOperatorOptions = {
  readonly subscriptionStatus?: string;
  readonly currentPeriodEnd?: Date;
};

/** Crée un exploitant de test avec un abonnement, actif par défaut. */
export async function createTestOperator(options: TestOperatorOptions = {}) {
  return db.operator.create({
    data: {
      name: "Exploitant Test",
      email: `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      passwordHash: await bcrypt.hash("password123", 4),
      subscription: {
        create: {
          plan: "STARTER",
          status: options.subscriptionStatus ?? "ACTIVE",
          currentPeriodEnd: options.currentPeriodEnd ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });
}

/** Crée une zone + un forfait actif prêts à être achetés, pour un opérateur donné. */
export async function createTestZoneWithForfait(operatorId: string) {
  const zone = await db.zone.create({
    data: { name: "Zone Test", operatorId },
  });
  const forfait = await db.forfait.create({
    data: { zoneId: zone.id, name: "1 heure", durationMinutes: 60, priceGnf: 3000, isActive: true },
  });
  return { zone, forfait };
}

/**
 * Associe un routeur (mode "direct", sans identifiants) à une zone.
 * NOTE: sans routeur, activatePaidTicket refuse d'activer le ticket — les
 * tests qui vont jusqu'à la génération du voucher en ont besoin. Le client
 * MikroTik utilisé en test est le mock (MIKROTIK_PROVIDER non défini).
 */
export async function createTestRouter(zoneId: string) {
  return db.mikrotikRouter.create({
    data: { zoneId, connectionMode: "direct" },
  });
}
