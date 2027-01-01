<p align="center">
  <img src="public/icons/icon-512-2027.png" alt="Icône Chess IR" width="140" height="140" />
</p>

<h1 align="center">Chess IR</h1>

<p align="center">
  <strong>La Nuit des Ombres</strong> — saison de janvier 2027<br />
  Le championnat d'échecs de la communauté — application web mobile, installable sur le téléphone.<br />
  <a href="https://chessir.vercel.app"><strong>chessir.vercel.app</strong></a>
  · <a href="docs/guide/guide-organisateur.pdf">Guide de l’organisateur (PDF)</a>
</p>

---

Les parties se jouent sur **Chess.com** ; **Chess IR** organise tout le reste : inscriptions et cotisations,
tirage de la semaine, défis à 22 h, détection et validation des résultats, classement, les 12 Ombres et leurs
masques, tickets et duels, semaine des équipes, combats du Roi, podium et prix.

L'application est pensée **d'abord pour le téléphone** : elle s'installe sur l'écran d'accueil comme une
application native (PWA), envoie des notifications push et se met à jour toute seule à chaque déploiement.

## Sommaire

- [La saison de janvier](#la-saison-de-janvier)
- [Fonctionnalités](#fonctionnalités)
- [Stack et architecture](#stack-et-architecture)
- [Sécurité et cohérence](#sécurité-et-cohérence)
- [Intégration Chess.com](#intégration-chesscom)
- [Application installable, notifications et mises à jour](#application-installable-notifications-et-mises-à-jour)
- [Développement local](#développement-local)
- [Tests](#tests)
- [Déploiement](#déploiement)
- [Documentation](#documentation)

## La saison de janvier

Du **dimanche 3 au dimanche 31 janvier 2027**. Le déroulé complet, côté organisation, est dans le
[guide de l’organisateur](docs/guide/guide-organisateur.pdf).

| Quand | Quoi |
|---|---|
| Dimanche, mardi, jeudi à 22 h | Matchs du classement général (limite 22 h 45, aucun forfait automatique) |
| Mercredi et samedi, jusqu'au 16 | Duels pour un masque, avec les tickets envoyés la veille au soir |
| 17 au 23 | Semaine des équipes : 6 équipes menées par les Ombres, 5 soirs, deux parties de blitz par échiquier |
| 23 au 24 | Vote de l'élu de chaque équipe, puis duels des élus contre les Ombres basses |
| 26 et 28 | Les deux derniers matchs du classement général |
| 27 | Duels des Ombres basses contre les hautes |
| 29 au 31 | Le Roi contre les 12 Ombres, quatre combats par soir, puis le podium |

- **Barème** : victoire 3, nulle 1, défaite 0, sans adversaire 3. Égalités : points ▸ victoires ▸ Buchholz ▸
  note. Un match non déclaré à la clôture est « non joué ».
- **Les Ombres** : le Roi (place 0) et 12 Ombres (1 à 6 hautes, 7 à 12 basses). Le masque suit **la place**,
  pas le joueur. Les autres joueurs sont les **Éveillés**.
- **Tickets** : 2 victoires sur les 3 derniers matchs. L'app propose, l'organisateur vérifie et envoie.
  Un duel ne compte ni au classement ni pour la note : il ne change que les masques.
- **Jetons** : gagnés en jouant, dépensés en boutique (phrase de défi, cadre, décor d'affiche, entrée de
  victoire, joker de report) ou misés sur les duels. Jamais convertis en argent.
- **Distinctions** : Le Mur, La Série, Le Tombeur, L'Ascension, Le Régulier, Le Podium.

Les saisons de novembre et décembre 2026 restent consultables (Classement ▸ Saisons précédentes).

## Fonctionnalités

**Pour les joueurs** — quatre onglets : Ce soir, Ombres, Classement, Moi.
- **Ce soir** : une seule page dont le contenu suit le moment (mon match, l'heure, défi envoyé ou reçu, en
  direct, résultat à confirmer, repos, semaine des équipes, vote, duels de titres, Roi, podium). La fonction
  qui décide de l'écran est pure et testée (`src/features/tonight/state.ts`).
- **Inscription à la saison** en quelques gestes, avec le numéro WhatsApp ; cotisation par Mobile Money
  validée par l'organisateur.
- **Défier sur Chess.com** depuis l'app, **détection automatique** de la partie, déclaration manuelle
  toujours possible, confirmation par l'adversaire, contestation arbitrée.
- **Ombres** : les 13 masques, la fiche de chaque Ombre, mon ticket et le choix de mon Ombre.
- **Classement** général, de la semaine et des équipes, avec les places gagnées ou perdues.
- **Moi** : ma place, mes distinctions, mes matchs, mes jetons et la boutique, mes réglages de notifications.
- **Partage** : affiches de match, de résultat, de classement, d'équipe et de podium, avec l'outil de partage
  du téléphone.
- **Grands moments** animés : victoire, nouveau masque, masque gardé ou perdu, élu, podium.

**Pour l'organisateur** — l'onglet Organiser, protégé côté serveur.
- **La soirée** en chiffres, et des blocs qui apparaissent au moment où ils servent : matchs à régler,
  tickets à envoyer, équipes à former, vote, combats du Roi, podium et prix.
- **Tirage** de la semaine (un onglet par soir, échange de joueurs), **clôture**, **arbitrage** avec raison
  visible des joueurs, historique des **décisions**.
- **Joueurs** (comptes libres, mot de passe provisoire, suspension), **cotisations**, **Ombres**,
  **fonctions** à allumer ou éteindre (jetons, boutique, mises, joker), **heure** des matchs.
- **Super admin** (un seul compte) : nommer ou retirer un admin, supprimer un compte en double qui n'a
  jamais joué.
- **Vérifier les calculs** : le classement est refait indépendamment et chaque écart est signalé.

## Stack et architecture

| Couche | Outils |
|---|---|
| Front | React 18, TypeScript, Vite, Tailwind CSS 4, Lucide, React Router — PWA (service worker, manifeste) |
| Back | Supabase : PostgreSQL, Auth, Realtime, Row Level Security, fonctions SQL `security definer`, pg_cron, 3 Edge Functions |
| Tests | Vitest (unitaires + intégration sur Supabase local) |
| Hébergement | Vercel (front statique) + Supabase |

Pas de serveur séparé : les règles sensibles vivent dans PostgreSQL, l'écran ne fait qu'aider.

```
src/
  features/<fonctionnalité>/  Une fonctionnalité par dossier : écrans, règles pures (rules.ts), appels à la base
    tonight/                  Ce soir (état du soir, défis, résultats)
    shadows/ tickets/         Les Ombres, les masques, les tickets et les duels
    teams/ election/ titles/  Semaine des équipes, vote de l'élu, duels de titres
    king/ podium/ finale/     Le Roi, le podium et les prix, la dernière semaine
    standings/ me/ shop/ …    Classement, Moi, boutique, jetons, mises, partage, notifications…
    organizer/                L'onglet Organiser
  lib/                        Appariement (pairing.ts), barème (scoring.ts), accès Supabase, PWA, push
  components/ state/          Interface commune, authentification et données du championnat (temps réel)
public/                       Service worker, manifeste, icônes
supabase/
  migrations/                 Schéma, fonctions, RLS (une migration par fonctionnalité)
  functions/chesscom-sync     Seul composant qui appelle l'API Chess.com
  functions/push-send         Envoi des notifications push (Web Push)
  functions/admin-users       Mot de passe provisoire (réservé à l'organisateur)
scripts/                      Données de démonstration (local uniquement), clés VAPID
tests/                        Unitaires (tests/*.test.ts) et intégration (tests/db)
docs/                         Guide de l'organisateur (LaTeX + PDF), cahier des charges, analyse Chess.com
```

## Sécurité et cohérence

- **Aucune écriture directe** des joueurs dans les tables de jeu : la RLS n'autorise que la lecture, et
  chaque action passe par une fonction SQL qui vérifie l'identité (`auth.uid()`) et le rôle. Un joueur ne
  modifie que quelques colonnes de son propre profil.
- **Les points ne sont jamais stockés** : le classement (`standings`) est une vue calculée à partir des matchs
  validés. Les duels et les combats du Roi en sont écartés. Une correction recalcule tout.
- **Les jetons** sont un carnet : chaque mouvement est une ligne, le solde se calcule.
- **Numéros de téléphone** dans une table à part : chacun lit le sien, l'adversaire seulement pendant le
  match, l'organisateur tout. Les numéros de réception des cotisations sont des réglages, jamais dans le code.
- **Concurrence** : verrous de ligne à chaque déclaration, réponse, choix de ticket ou envoi.
- **Traçabilité** : déclarations, confirmations, contestations et décisions de l'organisateur sont journalisées,
  avec leur raison.
- Les boutons de l'organisateur ne sont jamais la seule barrière : chaque fonction revérifie le rôle.

## Intégration Chess.com

- **Lecture seule** via l'API publique. Chess.com reste la seule plateforme de jeu.
- **Pseudo vérifié** à l'inscription, **figé pendant une saison en cours**.
- **Détection** des parties : une partie est retenue si elle correspond aux joueurs, aux couleurs, à la
  cadence et au soir du match ; sinon les joueurs déclarent, ou l'organisateur tranche.
- **Validation humaine obligatoire** : l'adversaire confirme toujours. Jamais de validation automatique.
- Chess.com indisponible → la déclaration manuelle reste possible.

## Application installable, notifications et mises à jour

- **Installation** : bouton « Installer l'application » (Android) ou marche à suivre iPhone
  (Safari ▸ Partager ▸ Sur l'écran d'accueil).
- **Notifications push** (Web Push, clés VAPID) : défi reçu, résultat à confirmer, ticket, rappel une heure
  avant le match (pg_cron). Chaque joueur choisit ce qu'il reçoit.
- **Mises à jour automatiques** : chaque build publie `/version.json` ; l'app installée vérifie la version au
  retour au premier plan et toutes les 10 minutes.
- Le service worker met en cache les fichiers du site, **jamais** les données Supabase ni Chess.com.

## Développement local

Prérequis : Node 20+, Docker (pour Supabase local).

```bash
npm install
npx supabase start            # Postgres/Auth/Realtime/Edge Functions + migrations
npx supabase status -o env    # affiche API_URL et ANON_KEY
cp .env.example .env          # renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
npm run seed:demo             # (optionnel) données de démonstration
npm run dev                   # http://localhost:5173
```

Comptes de démonstration (après `seed:demo`) : `admin@demo.chessir` (organisateur et super admin) et
`joueur01@demo.chessir` … `joueur12@demo.chessir`, mot de passe `chessir-demo`. Les données Chess.com de la
démo sont **fictives**.

Pour repartir de zéro : `npx supabase db reset`.

## Tests

```bash
npm run typecheck # TypeScript
npm test          # 201 tests unitaires : Ce soir, appariement, barème, tickets, équipes, Roi, podium, partage…
npm run test:db   # 191 tests d'intégration : RLS, inscription, cotisations, tirage, résultats, tickets et duels,
                  # jetons et mises, équipes, vote, Roi, podium, super admin…
npm run build
```

⚠️ `test:db` supprime les championnats de la base **locale** : relancez `npm run seed:demo` ensuite.

## Déploiement

Production : front sur **Vercel** (`chessir.vercel.app`), backend sur un projet **Supabase**.

### 1. Supabase

1. **Migrations : une par une**, jamais `supabase db push` sur la production. L'historique de production ne
   correspond pas aux numéros des fichiers du dépôt, et `db push` pourrait tout rejouer. Appliquer chaque
   nouveau fichier de `supabase/migrations/` dans une transaction, après avoir comparé les fonctions qu'il
   remplace avec celles en place.
2. Déployer les Edge Functions :
   ```bash
   npx supabase functions deploy chesscom-sync
   npx supabase functions deploy push-send
   npx supabase functions deploy admin-users
   ```
3. Secrets Supabase : `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` (générées par `npm run push:keys`). La clé
   privée ne va **jamais** dans Vercel ni dans Git.
4. **Authentication ▸ URL Configuration** : *Site URL* = `https://chessir.vercel.app`.
5. Créer son compte dans l'application, puis se nommer administrateur et super admin (éditeur SQL) :
   ```sql
   update public.profiles set role = 'admin', is_super_admin = true
   where id = (select id from auth.users where email = 'votre@email');
   ```

**Ne jamais lancer `seed:demo` en production** (le script refuse une URL non locale sans `--force`).

### 2. Vercel

1. Importer le dépôt (framework Vite, build `npm run build`, sortie `dist`).
2. Variables : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (clé *publishable/anon*, **jamais** la clé
   `service_role`) et `VITE_VAPID_PUBLIC_KEY`.
3. `vercel.json` gère le routage côté client et l'absence de cache pour `sw.js`, `version.json` et le manifeste.
4. Chaque fusion sur `main` redéploie ; les applications installées se mettent à jour d'elles-mêmes.

### 3. Lancer une saison

Dans l'onglet Organiser : remplir les réglages (numéro WhatsApp de l'organisateur, numéros MTN et Orange, réservés au super admin,
lien du groupe), publier les Ombres et le Roi, ouvrir les inscriptions, lancer la saison, puis publier le
premier tirage. Le détail est dans le [guide de l’organisateur](docs/guide/guide-organisateur.pdf).

## Documentation

| Document | Contenu |
|---|---|
| [`docs/guide/guide-organisateur.pdf`](docs/guide/guide-organisateur.pdf) | Guide de l'organisateur, saison de janvier : l'onglet Organiser pas à pas (source LaTeX à côté) |
| [`CHANGELOG.md`](CHANGELOG.md) | Une ligne par fonctionnalité livrée |
| [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md) | Cahier des charges v1.1 (novembre 2026) |
| [`docs/analyse-integration-chesscom.md`](docs/analyse-integration-chesscom.md) | Analyse de cohérence de l'intégration Chess.com |

Recompiler le guide : `cd docs/guide && latexmk -pdf guide-organisateur.tex`.
