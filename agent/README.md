# Agent local WiFi Manager

L'agent permet de vendre des tickets sur un routeur MikroTik **sans IP publique**, ce qui est le cas le plus courant dans les cybercafés et hotspots de quartier.

Il tourne en continu sur une machine branchée au **même réseau local** que le routeur : le PC du cybercafé, un mini-PC ou un Raspberry Pi. Toutes les quelques secondes, il demande à la plateforme s'il y a des tickets à activer, crée les utilisateurs Hotspot sur le routeur, puis renvoie le résultat.

```
Client WiFi ── paie ──▶ Plateforme ◀── HTTPS sortant ── Agent ── API RouterOS (LAN) ──▶ MikroTik
```

L'agent ouvre uniquement des connexions **sortantes**. Il n'y a donc ni redirection de port ni IP fixe à configurer chez l'exploitant. Les identifiants RouterOS restent sur cette machine et ne sont jamais envoyés à la plateforme.

## Prérequis

- **Node.js 20.6 ou plus récent** (pour l'option `--env-file`).
- Sur le routeur, **l'API RouterOS activée** (`/ip service enable api`, port 8728), accessible depuis la machine de l'agent.
- De préférence, **un utilisateur RouterOS dédié à l'agent**, avec seulement les droits nécessaires à la gestion des utilisateurs Hotspot (groupe avec les politiques `api`, `read` et `write`).

## Installation

1. Dans le dashboard, ouvre la zone, puis choisis **Connecter le routeur** → **Agent local**. La plateforme affiche une seule fois deux lignes : `AGENT_ROUTER_ID` et `AGENT_TOKEN`.
2. Sur la machine de l'agent, récupère le projet puis installe les dépendances :

   ```bash
   npm install
   ```

3. Crée la configuration :

   ```bash
   cp agent/.env.example agent/.env
   ```

   Colle les deux lignes du dashboard dans `agent/.env`, puis complète `WIFI_MANAGER_URL` et les accès RouterOS (`ROUTEROS_HOST`, `ROUTEROS_USER`, `ROUTEROS_PASSWORD`).
4. Vérifie la configuration :

   ```bash
   npm run agent -- --check
   ```

   Les deux lignes doivent commencer par ✓ : routeur joignable, plateforme joignable.
5. Lance l'agent :

   ```bash
   npm run agent
   ```

   Dans le dashboard, le routeur passe **En ligne** dans les secondes qui suivent.

## Le garder en marche

L'agent doit tourner en permanence : si la machine s'éteint, les ventes de la zone échouent. Pour qu'il redémarre tout seul avec la machine :

- **Windows** : crée une tâche planifiée « Au démarrage » qui exécute `npm run agent` dans le dossier du projet.
- **Linux / Raspberry Pi** : utilise un service `systemd` avec `Restart=always`.

## Dépannage

| Message | Cause probable |
|---|---|
| `Configuration invalide` | Une variable manque ou est mal recopiée dans `agent/.env`. |
| `✗ Routeur … injoignable` | Mauvaise IP, API RouterOS désactivée, ou identifiants RouterOS refusés. |
| `HTTP 401` / `Jeton refusé` | Le jeton a été régénéré depuis le dashboard : recopie les nouvelles lignes. |
| `fetch failed` | Pas d'accès internet, ou `WIFI_MANAGER_URL` incorrecte. |

Un jeton perdu ne peut pas être réaffiché : dans le dashboard, choisis **Modifier la configuration** pour en générer un nouveau. L'ancien jeton cesse alors de fonctionner.

## Fonctionnement côté plateforme

- `POST /api/agent/poll` : signal de vie de l'agent et récupération des commandes en attente.
- `POST /api/agent/commands/<id>/result` : retour du résultat d'une commande.

Une commande qui n'est pas récupérée dans les 10 secondes est annulée. Le ticket reste alors payé (`PAID`) et pourra être réactivé. Une commande récupérée mais restée sans réponse pendant plus d'une minute est renvoyée à l'agent. Cela ne crée pas de doublon sur le routeur : un utilisateur Hotspot déjà présent est traité comme un succès.

Voir `types/agent-protocol.ts` pour le format exact des échanges.
