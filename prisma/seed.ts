import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash("password123", 12);

  const operator = await db.operator.upsert({
    where: { email: "demo@wifimanager.gn" },
    update: {},
    create: {
      name: "Cybercafé Démo",
      email: "demo@wifimanager.gn",
      passwordHash,
      subscription: {
        create: {
          plan: "STARTER",
          status: "TRIALING",
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  const zone = await db.zone.create({
    data: {
      name: "Cybercafé Kaloum",
      address: "Kaloum, Conakry",
      operatorId: operator.id,
      forfaits: {
        create: [
          { name: "1 heure", durationMinutes: 60, priceGnf: 3000 },
          { name: "24 heures", durationMinutes: 1440, priceGnf: 15000 },
          { name: "7 jours", durationMinutes: 10080, priceGnf: 60000 },
        ],
      },
    },
  });

  console.log("Seed terminé.");
  console.log(`Exploitant démo : demo@wifimanager.gn / password123`);
  console.log(`Portail captif de test : /portal/${zone.id}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void db.$disconnect();
  });
