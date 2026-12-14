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

Ce dépôt contient un **MVP fonctionnel de bout en bout**, avec paiement Mobile Money encore en mode simulé (mock) par défaut, conforme à la portée Phase 1 du PRD :

| Fonctionnalité | Statut |
|---|---|
| Inscription / connexion exploitant | ✅ Fonctionnel |
| Création de zones WiFi | ✅ Fonctionnel |
| Connexion d'un routeur MikroTik | ✅ Fonctionnel (identifiants chiffrés au repos) |
| Configuration des forfaits | ✅ Fonctionnel |
| Portail captif client + achat de ticket | ✅ Fonctionnel |
| Paiement Mobile Money | 🟡 Mock par défaut. Intégrations **CinetPay** (`services/payment/cinetpay.ts`) et **Orange Money direct** (`services/payment/orange-money.ts`) codées, en attente des comptes marchands |
| Intégration RouterOS API réelle (IP publique directe) | ✅ Codée — `services/mikrotik/routeros-client.ts`, activée par `MIKROTIK_PROVIDER=routeros` |
| Intégration MikroTik en mode agent (routeurs sans IP publique) | ✅ Codée — client serveur `services/mikrotik/agent-client.ts`, routes `/api/agent/*`, agent local dans [`agent/`](./agent/README.md). À valider sur un vrai routeur |
| Facturation d'abonnement (côté exploitant → plateforme) | 🟡 Paiement d'abonnement fonctionnel (`/dashboard/subscription`) ; renouvellement récurrent automatique non implémenté |
| Dashboard admin plateforme | ✅ Fonctionnel (`/admin` : exploitants, revenus, abonnements à risque). Promouvoir un compte admin : `npm run make-admin` |

Les deux intégrations externes critiques (MikroTik et agrégateur de paiement) sont conçues **derrière une interface claire** (`MikrotikClient`, `PaymentAggregator`) précisément pour que brancher les vraies API n'impacte aucun autre fichier du projet — voir les commentaires `TODO` dans ces fichiers.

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
npm run agent        # agent local MikroTik (voir agent/README.md)
```

## Avant la mise en production

Ces points bloquants sont documentés dans le code (commentaires `TODO`) et dans `PRD.md` §11 (risques) :

1. **Valider les deux modes MikroTik sur un vrai routeur** (direct et agent), puis mettre `MIKROTIK_PROVIDER=routeros`. Prévoir aussi la réactivation des tickets restés `PAID` quand le routeur ou l'agent était hors ligne au moment du paiement.
2. **Activer le paiement réel** (CinetPay / Orange Money, code prêt) une fois les comptes marchands validés, et vérifier la signature des webhooks en conditions réelles.
3. **Passer de SQLite à PostgreSQL** (voir NOTE dans `prisma/schema.prisma`) pour la production multi-tenant.
4. **Retirer la route `/api/payments/mock-confirm`**, outil de développement uniquement (déjà désactivée automatiquement quand `NODE_ENV=production`, mais à supprimer du code avant le premier vrai déploiement).
5. **Automatiser le renouvellement récurrent** de l'abonnement exploitant (le paiement ponctuel existe déjà).

## Structure du projet

Voir `rules.md` §3 pour la convention détaillée. Résumé :

```
/app                    → routes Next.js (App Router)
/components              → composants UI réutilisables (1 composant/fichier)
/features/<domaine>      → logique métier par domaine (ex: features/tickets)
/lib                      → utilitaires purs (pricing, session, crypto)
/services                 → intégrations externes (MikroTik, paiement)
/agent                    → agent local MikroTik, installé chez l'exploitant
/types                    → schémas zod partagés
/prisma                   → schéma de base de données + seed
/tests                    → tests unitaires (Vitest)
/tests/integration        → tests d'intégration des routes API (base SQLite jetable prisma/test.db)
```
