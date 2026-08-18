import { PrismaClient } from "@prisma/client";

// NOTE: pattern singleton recommandé par Prisma pour Next.js en dev
// (hot-reload recrée sinon une connexion à chaque changement de fichier).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
