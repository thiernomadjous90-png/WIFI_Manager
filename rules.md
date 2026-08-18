# rules.md — Règles de développement pour l'agent IA

Ce document est la référence unique et contraignante pour tout agent IA (Claude Code, Cursor, Copilot, etc.) intervenant sur ce projet. En cas de conflit entre une instruction ponctuelle de l'utilisateur et ce fichier, l'agent doit signaler l'écart avant d'agir, sauf mention explicite « ignore rules.md pour cette tâche ».

---

## 1. Stack technique imposée

- **Langage** : TypeScript en **mode strict** (`"strict": true` dans `tsconfig.json`).
  - Le type `any` est **interdit**. Utiliser `unknown` + narrowing, des génériques, ou des types explicites.
  - Toute donnée externe (API, webhook, réponse MikroTik, réponse agrégateur de paiement) doit être validée et typée (ex. via `zod`) avant d'être utilisée dans le code métier.
- **Framework** : Next.js avec **App Router** (pas de Pages Router).
  - Utiliser les React Server Components par défaut ; `"use client"` uniquement quand c'est nécessaire (interactivité, hooks, état local).
- **UI** : React.
- **Styles** : Tailwind CSS en **utility-first exclusif**.
  - Pas de CSS custom sauf cas exceptionnel justifié en commentaire `NOTE:`.
  - Si une convention BEM est ponctuellement nécessaire (composant tiers non stylable en utility), l'isoler dans un fichier `.module.css` dédié et documenter pourquoi.
- **Markup** : HTML5 sémantique obligatoire (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`, `<button>` plutôt que `<div onClick>`, etc.) pour l'accessibilité et le SEO.

## 2. Paradigme de programmation

- Privilégier la **programmation fonctionnelle** : fonctions pures, pas d'effets de bord cachés, immuabilité des données.
- Ne pas muter directement un objet ou un tableau reçu en paramètre : retourner une nouvelle valeur (`map`, `filter`, spread `{...obj}`, `[...arr]`).
- Éviter les classes sauf si strictement requis par une librairie externe.
- Éviter les variables mutables (`let`) quand une expression fonctionnelle équivalente est possible ; préférer `const`.
- La logique métier complexe (ex. synchronisation paiement → création de voucher MikroTik) doit être exprimée sous forme de fonctions pures testables, séparées des effets de bord (appels réseau, écriture DB), qui restent isolés dans des couches dédiées (ex. `services/`, `adapters/`).

## 3. Architecture et organisation des fichiers

- **Un composant = un fichier.** Ne jamais regrouper plusieurs composants React non triviaux dans un même fichier : cela nuit à la lisibilité pour un agent IA qui doit garder un contexte limité.
- Taille indicative maximale : **~150-200 lignes par fichier**. Au-delà, découper en sous-composants ou extraire la logique dans un hook/utilitaire dédié.
- Structure de dossiers de référence :
```
/app                    → routes Next.js (App Router)
/components             → composants UI réutilisables (1 composant/fichier)
/features/<domaine>     → logique et composants propres à un domaine métier
                           (ex: features/tickets, features/payments, features/mikrotik)
/lib                     → utilitaires purs, sans effet de bord
/services                → appels externes (MikroTik API, agrégateur Mobile Money)
/types                   → types et schémas partagés (zod, interfaces)
/hooks                   → hooks React réutilisables
/tests                   → tests unitaires et d'intégration
```
- Un fichier ne doit avoir **qu'une seule responsabilité claire**. Si l'agent IA hésite à nommer un fichier, c'est souvent le signe qu'il fait trop de choses.
- Les secrets (clés API MikroTik, clés agrégateur de paiement) ne doivent **jamais** être écrits en dur dans le code : uniquement via variables d'environnement (`.env`, jamais commité).

## 4. Design et UX

- Mobile-first obligatoire : le portail captif est majoritairement utilisé sur téléphones d'entrée de gamme et connexions lentes.
- Poids des pages critiques (portail captif) : minimiser le JavaScript envoyé au client, privilégier le rendu serveur.
- Contraste et taille de police suffisants pour une lisibilité en extérieur / faible luminosité d'écran.
- Tout élément interactif doit être accessible au clavier et porter un label explicite (`aria-label` si le texte visible ne suffit pas).
- Les montants doivent toujours être affichés avec la devise locale (GNF) et un format lisible (espaces de milliers).
- Pas de dark pattern : le prix et la durée du forfait doivent être visibles avant toute action de paiement.

## 5. Tests

- Framework de test unitaire/intégration : **Vitest** + **React Testing Library**.
- Framework de test end-to-end : **Playwright**, en priorité sur le parcours critique (achat de ticket → paiement → accès WiFi).
- Toute fonction pure de logique métier (calcul de prix, validation de forfait, mapping paiement → voucher) doit avoir un test unitaire associé, écrit dans le même dossier sous `*.test.ts`.
- Tout endpoint API (webhook de paiement, création de voucher) doit avoir au moins un test d'intégration couvrant le cas nominal et un cas d'échec.
- Avant tout push sur une branche partagée, l'agent IA doit exécuter localement :
  1. `tsc --noEmit` (vérification stricte des types)
  2. Les tests unitaires (`vitest run`)
  3. Le linter (`eslint`)
- Un push ne doit jamais casser la compilation TypeScript ni les tests existants.

## 6. Workflow Git

- **Fréquence de commit** : un commit par unité de travail cohérente et fonctionnelle (pas de commit géant en fin de journée). Un agent IA doit committer dès qu'une fonctionnalité ou une correction est complète et testée.
- **Fréquence de push** : push vers GitHub **au minimum une fois par session de travail**, et systématiquement avant de clore une tâche donnée par l'utilisateur — ne jamais laisser du travail non poussé après une tâche terminée.
- **Format des commits** : Conventional Commits obligatoire.
  - `feat: ajoute le formulaire de choix de forfait`
  - `fix: corrige la synchronisation voucher MikroTik`
  - `refactor: extrait la logique de calcul de prix dans lib/pricing.ts`
  - `test: ajoute les tests du webhook de paiement`
  - `chore: met à jour les dépendances`
- **Branches** : jamais de commit direct sur `main`. Une branche par fonctionnalité (`feat/portail-captif`, `fix/webhook-paiement`), fusionnée via pull request même en solo, pour garder un historique clair.
- Chaque pull request doit avoir une description résumant *quoi* et *pourquoi* (pas seulement la liste des fichiers modifiés).

## 7. Documentation dans le code

- Tout bloc de logique métier non trivial (ex. règles de synchronisation paiement/voucher, gestion des cas d'échec MikroTik, calcul de prorata d'abonnement) doit être précédé d'un commentaire préfixé par `NOTE:` expliquant **le pourquoi**, pas le quoi.
  ```ts
  // NOTE: on retente 3 fois la création du voucher MikroTik avant d'annuler
  // le paiement, car le routeur peut être temporairement injoignable sans
  // que cela signifie un échec définitif.
  ```
- Ne pas documenter l'évident (`// incrémente i de 1`). La documentation sert à transmettre une décision ou une contrainte métier, pas à paraphraser le code.
- Chaque module dans `/services` et `/features` doit avoir un court commentaire d'en-tête de fichier expliquant sa responsabilité.

## 8. Directives spécifiques pour l'agent IA

- **Ne jamais inventer une intégration** (endpoint MikroTik, endpoint agrégateur de paiement) : si la documentation exacte de l'API n'est pas disponible dans le contexte, l'agent doit le signaler explicitement plutôt que de produire du code basé sur une supposition.
- **Ne jamais désactiver le mode strict TypeScript** ni ajouter de `// @ts-ignore` pour contourner une erreur de type sans explication en commentaire `NOTE:` justifiant pourquoi c'est nécessaire.
- **Ne jamais committer de secret** (clé API, token, identifiants MikroTik) : toujours passer par des variables d'environnement, et vérifier qu'un fichier `.env.example` (sans valeurs réelles) documente les variables attendues.
- **Poser une question avant d'agir** si une instruction est ambiguë sur un point impactant l'architecture multi-tenant ou la sécurité des paiements — ne pas deviner silencieusement.
- **Ne pas introduire de nouvelle dépendance** sans la justifier brièvement (pourquoi cette librairie plutôt que du code natif ou une librairie déjà présente).
- **Respecter la portée du MVP définie dans `PRD.md`** : ne pas construire de fonctionnalités hors scope Phase 1 sans validation explicite.
- Après toute modification significative, l'agent doit résumer en une ou deux phrases ce qui a changé et pourquoi, pour garder une trace lisible par un humain ou par une autre IA reprenant le projet plus tard.

## 9. Sécurité

- Aucune donnée de carte ou de compte Mobile Money ne transite ni n'est stockée côté plateforme : toute la sensibilité du paiement est déléguée à l'agrégateur (CinetPay/PawaPay/Kkiapay).
- Les webhooks de confirmation de paiement doivent être vérifiés via signature/secret partagé avant d'être traités (jamais faire confiance à un webhook non authentifié).
- Les identifiants de connexion aux routeurs MikroTik des exploitants doivent être chiffrés au repos (pas stockés en clair en base de données).
- Toute route d'API modifiant des données (création de voucher, changement d'abonnement) doit vérifier l'authentification et l'appartenance de la ressource au bon tenant (un exploitant ne doit jamais pouvoir agir sur les données d'un autre exploitant).
