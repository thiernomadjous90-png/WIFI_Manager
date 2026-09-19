// NOTE: exécuté par Vitest AVANT le chargement des fichiers de test (voir
// vitest.integration.config.ts, setupFiles) — les routes API importées
// ensuite (lib/db.ts, lib/session.ts, lib/crypto.ts, services/payment/*)
// lisent ces variables au moment de leur propre initialisation. Aucune
// vraie valeur ici : ce fichier est commité (rules.md #9).

process.env.DATABASE_URL ??= "file:./prisma/test.db";
process.env.SESSION_SECRET ??= "test-session-secret-at-least-32-characters-long";
process.env.CREDENTIALS_ENCRYPTION_KEY ??= "test-encryption-key-at-least-32-characters";
process.env.CINETPAY_API_KEY ??= "test-cinetpay-api-key";
process.env.CINETPAY_SITE_ID ??= "test-cinetpay-site-id";
process.env.CINETPAY_SECRET_KEY ??= "test-cinetpay-secret-key";
process.env.APP_BASE_URL ??= "http://localhost:3000";
process.env.MOCK_WEBHOOK_SECRET ??= "test-webhook-secret";
