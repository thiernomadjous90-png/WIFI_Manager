# PRD — Plateforme SaaS de vente automatisée de tickets WiFi

## État d'avancement (mis à jour au 14/12/2026)

| Fonctionnalité | Statut |
|---|---|
| Inscription / connexion exploitant | ✅ Fonctionnel |
| Gestion des zones WiFi, forfaits | ✅ Fonctionnel |
| Connexion routeur MikroTik — mode direct (IP publique) | ✅ Client RouterOS API codé, à valider sur un vrai routeur |
| Connexion routeur MikroTik — mode agent (sans IP publique) | 🟠 Partiel — modèle de données et jeton d'agent prêts ; client serveur, API de polling et agent local à développer |
| Portail captif client + achat de ticket | ✅ Fonctionnel (paiement en mode mock) |
| Paiement Mobile Money | 🟡 Intégrations **CinetPay** et **Orange Money direct** codées, en attente de validation des comptes marchands (KYC en cours) |
| Facturation d'abonnement (exploitant → plateforme) | 🟡 Paiement d'abonnement fonctionnel (mode mock) ; renouvellement récurrent automatique à faire |
| Dashboard admin plateforme | ✅ Fonctionnel (vue exploitants, revenus, abonnements à risque) |

**Décision prise** : l'agrégateur de paiement retenu est **CinetPay** (voir §9 mis à jour ci-dessous). PayCard (acteur guinéen local) a été évalué mais écarté pour l'instant faute de documentation API officielle publique — à reconsidérer si PayCard fournit un jour un accès développeur documenté.

Détail technique complet : voir `README.md` à la racine du dépôt.

---

## 1. Vision produit

Permettre aux exploitants de zones WiFi (cybercafés, hotspots de quartier, hôtels, résidences) en Guinée et en Afrique de l'Ouest d'automatiser entièrement la vente de leurs tickets d'accès internet, en remplaçant la gestion manuelle des vouchers par un portail en ligne connecté directement à leurs routeurs MikroTik, avec paiement par Mobile Money.

La plateforme est un **SaaS multi-tenant** : chaque exploitant paie un abonnement mensuel pour utiliser le service sur une ou plusieurs de ses zones WiFi.

## 2. Problème à résoudre

Aujourd'hui, la majorité des exploitants de zones WiFi :
- génèrent et vendent leurs tickets manuellement (impression, saisie manuelle dans le MikroTik User Manager) ;
- n'ont aucune vue en temps réel sur leurs ventes ;
- perdent du temps et de l'argent avec le comptage manuel, les erreurs de caisse, le vol de tickets ;
- ne peuvent pas vendre à distance ou en libre-service (le client doit passer par un agent physique) ;
- n'ont aucun historique ni statistique pour piloter leur activité.

## 3. Public cible

### 3.1 Utilisateur payant — l'exploitant (client de la plateforme)
- Gérant de cybercafé, hotspot de quartier, hôtel, résidence, campus.
- Peu ou pas de compétences techniques.
- Utilise un ou plusieurs routeurs MikroTik.
- Sensible au prix, veut un ROI rapide (gain de temps + réduction des pertes).

### 3.2 Utilisateur final — le client de l'exploitant
- Se connecte au WiFi via son téléphone.
- Paie via Mobile Money (Orange Money, MTN MoMo).
- Veut un accès immédiat sans contact humain.

### 3.3 Administrateur — toi (opérateur de la plateforme SaaS)
- Gère les comptes exploitants, les abonnements, la facturation, le support.

## 4. Proposition de valeur

| Pour l'exploitant | Pour le client final |
|---|---|
| Vente automatique 24/7, sans agent | Achat en 2 minutes depuis son téléphone |
| Zéro gestion manuelle de vouchers | Paiement Mobile Money familier |
| Statistiques de vente en temps réel | Connexion immédiate après paiement |
| Multi-sites gérés depuis un seul dashboard | Pas besoin de se déplacer |

## 5. Modèle de revenus

**Abonnement mensuel récurrent (SaaS)** facturé à l'exploitant, structuré en paliers :

| Palier | Cible | Limites indicatives |
|---|---|---|
| Starter | Petit cybercafé, 1 zone | 1 routeur, volume de tickets limité, support email |
| Pro | Hotspot actif, plusieurs zones | Jusqu'à 5 routeurs, tickets illimités, statistiques avancées |
| Business | Chaîne / opérateur multi-sites | Routeurs illimités, accès API, support prioritaire |

*(Les seuils précis seront ajustés après les premiers retours terrain.)*

## 6. Portée du MVP (Phase 1)

### Inclus
1. **Inscription / onboarding exploitant** (compte, ajout d'une zone WiFi, ajout d'un routeur MikroTik).
2. **Connexion au routeur MikroTik** via RouterOS API (ou agent local si le routeur n'a pas d'IP publique) pour créer/révoquer automatiquement les utilisateurs Hotspot.
3. **Configuration des forfaits** par l'exploitant (durée, volume de données, prix).
4. **Portail captif client** : le client choisit un forfait, paie en Mobile Money, reçoit son code de connexion, est connecté automatiquement.
5. **Paiement Mobile Money** via **CinetPay** (agrégateur retenu — voir "État d'avancement" en tête de document), couvrant Orange Money et MTN MoMo en Guinée.
6. **Dashboard exploitant minimal** : ventes du jour, historique, statut du/des routeur(s).
7. **Facturation d'abonnement** de l'exploitant vers la plateforme (paiement récurrent).
8. **Authentification** (exploitant) et gestion de session sécurisée.

### Explicitement hors MVP (Phase 2+)
- Statistiques avancées / exports comptables.
- Application mobile native.
- Multi-langue.
- Gestion d'équipe (plusieurs comptes par exploitant, rôles).
- Marketplace de forfaits inter-exploitants.
- Support RADIUS centralisé (au-delà de RouterOS API direct/agent).
- Programme de fidélité / codes promo pour le client final.

## 7. Parcours utilisateurs clés

### 7.1 Parcours exploitant (onboarding)
1. Inscription sur la plateforme → choix d'un palier d'abonnement.
2. Ajout d'une zone WiFi (nom, adresse).
3. Connexion du routeur MikroTik (saisie IP/identifiants, ou installation de l'agent local si pas d'IP publique).
4. Création des forfaits (ex. 1h / 500 GNF, 24h / 5000 GNF).
5. Le portail captif de la zone est actif → prêt à vendre.

### 7.2 Parcours client final (achat de ticket)
1. Le client se connecte au réseau WiFi de l'exploitant → redirection automatique vers le portail captif.
2. Il choisit un forfait affiché.
3. Il paie via Mobile Money (Orange Money / MTN MoMo).
4. Paiement confirmé → un utilisateur Hotspot est créé en temps réel sur le MikroTik.
5. Le client est connecté automatiquement, ou reçoit un code à saisir.

## 8. Exigences non-fonctionnelles

- **Fiabilité de la synchronisation paiement → accès WiFi** : un paiement confirmé doit se traduire en accès actif en quelques secondes, avec gestion des échecs (retry, alerte).
- **Sécurité** : aucune donnée de paiement sensible stockée côté plateforme (délégué à l'agrégateur) ; connexions aux routeurs chiffrées ; secrets/API keys jamais exposés côté client.
- **Disponibilité** : le portail captif doit rester fonctionnel même en cas de latence réseau côté exploitant (dégradation progressive, pas de panne totale).
- **Scalabilité multi-tenant** : l'architecture doit supporter l'ajout de nouveaux exploitants et routeurs sans changement structurel.
- **Accessibilité** : le portail captif doit être utilisable sur des téléphones bas de gamme, connexions lentes, écrans petits (le client final l'utilise en plein achat, souvent en situation de faible connectivité).
- **Localisation** : devises locales (GNF), formats de date/heure locaux.

## 9. Architecture technique (haut niveau)

- **Frontend** : portail captif client + dashboard exploitant + back-office admin.
- **Backend** : API centrale gérant l'authentification, les abonnements, les forfaits, l'orchestration des paiements et la communication avec les routeurs.
- **Intégration MikroTik** : connexion RouterOS API directe (si IP publique disponible) ou agent local léger installé chez l'exploitant, établissant une connexion sortante vers la plateforme.
- **Intégration paiement** : **CinetPay** (webhook de confirmation → rappel obligatoire de leur API de vérification avant tout traitement, exigence explicite de leur documentation — voir `services/payment/cinetpay.ts`). Un même mécanisme sert à la fois les achats de tickets clients et les factures d'abonnement exploitant, distingués par le préfixe de leur référence de paiement (`TCK-` / `SUB-`).
- **Base de données** : modèle multi-tenant (exploitant → zones → routeurs → forfaits → ventes).

*(Détail de la stack technique et des conventions de développement : voir `rules.md`.)*

## 10. Indicateurs de succès (KPIs)

- Nombre d'exploitants actifs payants (abonnement en cours).
- Taux de rétention mensuel des exploitants.
- Volume de tickets vendus / mois via la plateforme.
- Taux de réussite paiement → accès activé (fiabilité technique).
- Temps moyen entre paiement et connexion effective du client final.
- Churn mensuel.

## 11. Risques principaux

| Risque | Impact | Mitigation |
|---|---|---|
| Routeurs sans IP publique fixe | Bloque l'intégration directe | Agent local léger en connexion sortante |
| Délai d'obtention des accès API Mobile Money | Retardait le MVP | ✅ Résolu — CinetPay retenu, code d'intégration prêt ; validation KYC du compte en cours |
| Faible littératie numérique des exploitants | Adoption lente | Onboarding assisté, UX très simplifiée |
| Connectivité instable côté client final | Paiement/voucher non synchronisé | Mécanisme de retry + confirmation asynchrone robuste |

## 12. Roadmap indicative

- **Phase 1 (MVP, semaines)** : voir portée MVP ci-dessus.
- **Phase 2** : statistiques avancées, gestion multi-utilisateurs par exploitant, support RADIUS.
- **Phase 3** : expansion géographique (autres pays d'Afrique de l'Ouest), application mobile.
