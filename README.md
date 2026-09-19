# WiFi Manager

Plateforme SaaS permettant aux exploitants de zones WiFi (cybercafés, hotspots) d'automatiser la vente de leurs tickets d'accès internet via un portail en ligne, payé en Mobile Money, connecté à leurs routeurs MikroTik.

📄 Spécifications complètes : [`PRD.md`](./PRD.md)
📐 Règles de développement pour l'agent IA : [`rules.md`](./rules.md)

## Stack technique

- TypeScript (mode strict, `any` interdit)
- Next.js 14 (App Router) / React
- Tailwind CSS (utility-first)
- Prisma + SQLite en développement
- Vitest + React Testing Library, Playwright (E2E à venir)

## État d'avancement de ce scaffold

Ce dépôt contient un **MVP fonctionnel de bout en bout, avec intégrations MikroTik et Mobile Money simulées (mock)**, conforme à la portée Phase 1 du PRD :

| Fonctionnalité | Statut |
|---|---|
| Inscription / connexion exploitant | ✅ Fonctionnel |
| Création de zones WiFi | ✅ Fonctionnel |
| Connexion d'un routeur MikroTik | ✅ Fonctionnel (identifiants chiffrés au repos) |
| Configuration des forfaits | ✅ Fonctionnel |
| Portail captif client + achat de ticket | ✅ Fonctionnel |
| Paiement Mobile Money | 🟡 **Mocké** — voir `services/payment/aggregator.ts` |
| Intégration RouterOS API réelle (IP publique directe) | ✅ Codée — voir `services/mikrotik/routeros-client.ts` |
| Intégration MikroTik en mode agent (routeurs sans IP publique) | ✅ Codée — voir `services/mikrotik/agent-client.ts` et le dossier `/agent` |
| Facturation d'abonnement (côté exploitant → plateforme) | 🔜 Non implémentée (modèle de données prêt, UI à faire) |
| Dashboard admin plateforme | 🔜 Non implémenté |

Les deux intégrations externes critiques (MikroTik et agrégateur de paiement) sont conçues **derrière une interface claire** (`MikrotikClient`, `PaymentAggregator`) précisément pour que brancher les vraies API n'impacte aucun autre fichier du projet. C'est la prochaine étape prioritaire avant toute mise en production — voir les commentaires `TODO` dans ces deux fichiers.

## Démarrage en local

```bash
npm install
cp .env.example .env
# Générer de vrais secrets pour SESSION_SECRET et CREDENTIALS_ENCRYPTION_KEY :
# openssl rand -base64 32

npx prisma migrate dev --name init
npm run db:seed   # crée un compte de démo + une zone avec 3 forfaits

npm run dev
```

Compte de démonstration créé par le seed :
- Email : `demo@wifimanager.gn`
- Mot de passe : `password123`

Le seed affiche aussi l'URL du portail captif de test (`/portal/<zoneId>`).

### Tester le flux d'achat complet (mock)

1. Aller sur `/portal/<zoneId>` (donné par le seed).
2. Choisir un forfait, saisir un numéro de téléphone, valider.
3. Sur l'écran de simulation, cliquer sur « Simuler le paiement réussi ».
4. Un code voucher s'affiche — dans le dashboard exploitant, la vente apparaît en statut `ACTIVATED`.

## Commandes utiles

```bash
npm run dev          # serveur de développement
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
npm test              # vitest run (tests unitaires, fonctions pures)
npm run test:integration  # tests d'intégration des routes API (vraie base SQLite jetable)
npm run prisma:migrate
npm run db:seed
```

## Avant la mise en production

Ces points bloquants sont documentés dans le code (commentaires `TODO`) et dans `PRD.md` §11 (risques) :

1. **Remplacer `MockMikrotikClient`** par une vraie intégration RouterOS API — décider entre connexion directe (routeurs avec IP publique) et agent local (routeurs sans IP publique, cas le plus fréquent en zone résidentielle/cybercafé).
2. **Remplacer `MockPaymentAggregator`** par un agrégateur réel couvrant Orange Money / MTN MoMo (CinetPay, PawaPay ou Kkiapay), avec vérification de signature de webhook effective.
3. **Passer de SQLite à PostgreSQL** (voir NOTE dans `prisma/schema.prisma`) pour la production multi-tenant.
4. **Retirer la route `/api/payments/mock-confirm`**, outil de développement uniquement (déjà désactivée automatiquement quand `NODE_ENV=production`, mais à supprimer du code avant le premier vrai déploiement).
5. **Implémenter la facturation d'abonnement récurrente** de l'exploitant vers la plateforme.

## Structure du projet

Voir `rules.md` §3 pour la convention détaillée. Résumé :

```
/app                    → routes Next.js (App Router)
/components              → composants UI réutilisables (1 composant/fichier)
/features/<domaine>      → logique métier par domaine (ex: features/tickets)
/lib                      → utilitaires purs (pricing, session, crypto)
/services                 → intégrations externes (MikroTik, paiement)
/types                    → schémas zod partagés
/prisma                   → schéma de base de données + seed
/tests                    → tests unitaires (Vitest)
```
