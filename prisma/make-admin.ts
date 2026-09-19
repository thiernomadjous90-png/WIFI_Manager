import { PrismaClient } from "@prisma/client";

// NOTE: script à exécuter manuellement (npx tsx prisma/make-admin.ts <email>)
// sur ta propre machine, avec accès direct à la base — volontairement PAS
// une action possible depuis l'interface web, pour qu'aucun exploitant ne
// puisse jamais se donner ce statut lui-même (rules.md #9).

const db = new PrismaClient();

async function main(): Promise<void> {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage : npx tsx prisma/make-admin.ts <email>");
    process.exitCode = 1;
    return;
  }

  const operator = await db.operator.findUnique({ where: { email } });
  if (!operator) {
    console.error(`Aucun compte trouvé avec l'email ${email}. Crée d'abord ton compte via /register.`);
    process.exitCode = 1;
    return;
  }

  await db.operator.update({ where: { id: operator.id }, data: { isAdmin: true } });
  console.log(`${email} est maintenant administrateur de la plateforme.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void db.$disconnect();
  });
