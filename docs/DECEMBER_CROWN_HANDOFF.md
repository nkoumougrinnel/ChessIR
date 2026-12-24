# Chess IR — Passation : DECEMBER CROWN

> Document de passation rédigé par Claude (claude.ai) pour Claude Code.
> Il résume tout ce qui a été décidé avec Germain le 29/11/2026 : état de la base, format validé de l'événement de décembre, et ce qu'il faut développer.
> **Lis-le en entier avant de toucher au code.** Les choix ci-dessous sont validés par Germain ; ne les change pas sans lui demander.

---

## 1. Contexte

- **Chess IR** : compétition d'échecs entre étudiants/amis (Yaoundé), parties jouées sur Chess.com, suivi dans l'app `https://chessir.vercel.app`.
- Dépôt : `nkoumougrinnel/ChessIR`. Base : **Supabase**, projet `ChessIR`, id `aarclsbqzogbjkanueqi` (région eu-west-1).
- Germain est l'admin (`profiles.role = 'admin'`).
- Le fuseau du tournoi est `Africa/Douala`.

## 2. Bilan du NOVEMBER CHALLENGE (terminé le 29/11 à 18h)

- 1 semaine (démarrée le 23/11), 3 rondes (23, 25, 27/11), 24 matchs : 16 validés, 8 `unplayed`.
- Classement final (vue `standings`) : 1. Abdourahim 9 pts (3/3), 2. Germain 6, 3. Evijo30 6, puis Sheitan et Jovan 6.
- Problème principal : appariements trop déséquilibrés (le mieux classé a gagné 11 parties sur 14 ; écarts jusqu'à ~750 Elo). Certains joueurs ont perdu tous leurs matchs (i_amkamiiii 0/3, Ricko 0/2). D'où le nouveau format.
- **À faire** : `tournaments.status` est encore `active` pour NOVEMBER CHALLENGE → le passer à `finished` (+ `finished_at`). La semaine 1 est probablement encore `active` aussi → `closed`.

### Nettoyage déjà fait dans la base (le 29/11)
- Comptes **Azertyj** et **Michel** supprimés (profiles + auth.users + chesscom_profiles + username_changes).
- **Ayano-ko** retiré des `participants` de novembre (inscrit par erreur, aucune partie). Son compte existe toujours.

## 3. Ce que dit le schéma actuel (points importants)

Tables publiques principales : `profiles`, `tournaments`, `participants`, `weeks`, `rounds`, `matches`, `byes`, `match_results` (journal des actions), `standings_snapshots`, `notifications`, `achievements`, `player_achievements`, `chesscom_profiles`, `chesscom_games` (détection automatique des parties Chess.com), `match_challenges` (défis en direct), `push_subscriptions`, `app_settings`, `username_changes`. Vues : `participant_games`, `standings`, `week_standings`.

- Les points sont liés à `participants` (une ligne par joueur **et par tournoi**). La vue `standings` partitionne le rang par `tournament_id` → un nouveau tournoi repart bien à zéro. **À vérifier côté front** : la page Classement doit filtrer sur le tournoi en cours, pas tout mélanger.
- Points : 3 victoire / 1 nul / 0 défaite (via `participant_games`), départage par victoires puis Buchholz.
- Contraintes qui vont **bloquer** le nouveau format :
  - `rounds.number` est limité à `1..3` → la phase 3 et la phase 4 ont plus de 3 jours de jeu par semaine ;
  - `weeks.start_date` doit être un lundi (OK si on garde des semaines lundi → dimanche) ;
  - `byes.points` ∈ {0,1,3}.
- `participants.initial_elo` existe (rempli pour la plupart). Le champ `chesscom_profiles.ratings` (jsonb) n'a pas renvoyé de valeur sur le chemin `chess_rapid.last.rating` → vérifier la structure réelle avant de s'en servir.
- `tournaments.chesscom_time_classes` = `{rapid}` : la détection automatique ne prend que les parties rapides.

## 4. Joueurs pour décembre (~20)

- Anciens (novembre) : Abdourahim, i_amkamiiii, Ange, Sheitan, Deus_ex_machinax, Evijo30, Fernando, Hmksenpai, Jovan, Julieops, Claudec24_RC, Ricko, Rostand, _ASSER_, Germain.
- Nouveaux : De Ben, El professor, The Special one, Vvicks21, Ayano-ko.
- **Question ouverte** : XAVIER KODA (0 partie en novembre) n'apparaît pas dans les listes de Germain. Avec lui on serait 21 → demander à Germain avant d'inscrire.
- Le format est pensé pour **20 joueurs = 4 équipes de 5**. S'il y a un joueur en plus, il devient remplaçant dans l'équipe la plus faible sur le papier.

## 5. Le format validé : DECEMBER CROWN (nom de travail)

Calendrier 2026 : lundi 30/11, vendredi 25/12, jeudi 31/12.

### Note Chess IR (clé de tout le système)
- Note de type **Elo** calculée par l'app, mise à jour après chaque partie validée.
- Valeur de départ : Elo Chess.com (le meilleur, pas forcément l'actuel) ou `initial_elo` ; les résultats de novembre peuvent servir d'indice de départ, mais **aucun point de novembre n'est reporté**.
- Elle sert aux appariements de la phase 1, à la formation des équipes, à la qualification Rois/Challengers et à l'ordre des tickets.
- Le classement général à points (3/1/0) reste affiché tout le mois, à côté de la note.

### PHASE 1 — Qualifications (lun 30/11 → dim 6/12)
- 3 parties : lundi 30, mercredi 2, vendredi 4. Chaque joueur affronte un adversaire **de note proche** (pas de tirage aléatoire sur tout le groupe).
- Week-end : formation des **4 équipes de 5** par chapeaux :
  - classement par note Chess IR ; chapeau 1 = 4 meilleurs, chapeau 2 = 5e-8e, … chapeau 5 = 17e-20e ;
  - chapeau 1 : **tirage au sort** pour savoir quel capitaine va dans quelle équipe ;
  - chapeaux suivants : le plus fort du chapeau va à l'équipe dont la **somme des notes est la plus faible**, le suivant à l'équipe suivante, etc. (équilibrage glouton) ;
  - les capitaines (chapeau 1) choisissent le nom de leur équipe → prévoir que l'admin ou le capitaine puisse le saisir.
- La cotisation doit être payée avant le dimanche 6/12 (suivi manuel par Germain ; un simple statut « payé » par participant serait utile).

### PHASE 2 — La Guerre des Équipes (lun 7/12 → dim 20/12)
- Chaque joueur a un **rang** dans son équipe (1 à 5, issu du chapeau).
- Chaque joueur affronte **le joueur du même rang** dans chacune des 3 autres équipes.
- Semaine A (lundi 7, mercredi 9, vendredi 11) : une rencontre par jour (rotation des équipes), joueur de l'équipe X avec les **blancs**.
- Semaine B (lundi 14, mercredi 16, vendredi 18) : mêmes adversaires, **couleurs inversées**.
- → 6 parties par joueur, 3 par semaine, toujours contre son niveau.
- Deux coéquipiers ne s'affrontent **jamais**.
- **Rencontre** équipe vs équipe = 5 duels. L'équipe qui gagne le plus de duels gagne la rencontre : 3 pts (victoire), 1 pt (égalité), 0 (défaite).
- Classement des équipes : points de rencontres, puis total de duels gagnés, puis confrontation directe.
- Pas de réordonnancement des rangs en cours de phase (la note Chess IR suffit à corriger un joueur mal placé pour la suite).
- Samedi 19/12 : sacre de l'**équipe championne** ; classement par note Chess IR (phases 1 + 2) → **8 premiers = Tournoi des Rois**, **12 autres = Coupe des Challengers**. Les équipes s'arrêtent là ; la suite est individuelle.

### PHASE 3 — Les Tournois de Noël (lun 21/12 → ven 25/12)
- **Tournoi des Rois (8)** : élimination directe, têtes de série par note (1-8, 2-7, 3-6, 4-5).
  - Quarts : lundi 21 + mardi 22 (aller-retour : une partie avec les blancs, une avec les noirs).
  - Demies : mercredi 23 + jeudi 24 (aller-retour).
  - **Finale : vendredi 25**.
  - En cas d'égalité 1-1 sur un aller-retour : prévoir un départage (partie supplémentaire en blitz, à confirmer avec Germain).
- **Coupe des Challengers (12)** :
  - 3 tours : lundi 21, mardi 22, mercredi 23 (appariements par note proche, sans rejouer le même adversaire).
  - Jeudi 24 : demies pour les 4 meilleurs ; les 8 autres jouent un match de classement.
  - **Finale : vendredi 25**.
- Le 25 : titres « Roi de Chess IR » et « Champion des Challengers ».

### PHASE 4 — La Course aux Couronnes (sam 26/12 → jeu 31/12)
Deux couronnes : **couronne des Rois** et **couronne des Challengers**, portées au départ par les deux champions du 25.

- **Samedi 26 + dimanche 27 : duels pour un ticket** (mini-tableau à élimination directe, même format pour les Rois et les Challengers ; les deux champions et les finalistes se reposent).
  - Joueurs : les 6 éliminés du tableau de 8 (4 perdants des quarts + 2 perdants des demies). Côté Challengers, les perdants du barrage n'y participent pas.
  - Samedi 26 (ronde 11) : les 4 perdants des quarts, par tête de série de Noël : meilleur contre moins bon, 2e contre 3e.
  - Dimanche 27 (ronde 12) : les 2 perdants des demies contre les 2 gagnants du samedi (le perdant de demie le mieux classé affronte le gagnant du samedi le moins bien classé). Publiable seulement quand les duels du samedi sont décidés.
  - Duels secs ; en cas de nulle, parties de départage jusqu'à un vainqueur.
  - Les 2 gagnants du dimanche obtiennent les **2 tickets** (ticket n°1 = le mieux classé).
  - Dans chaque tournoi, le **finaliste battu** reçoit un ticket direct.
- **Lundi 28 → mercredi 30 : les défis.**
  - Rois (1 défi/jour) : lun 28 = ticket n°2, mar 29 = ticket n°1, mer 30 = finaliste battu.
  - Challengers (même calendrier que les Rois, 1 défi par jour) : lun 28 = ticket n°2, mar 29 = ticket n°1, mer 30 = finaliste battu.
  - Ordre : du moins bien classé au mieux classé (ticket n°1 = le meilleur) → le plus dangereux passe en dernier.
- **Règles des couronnes** :
  - la file d'attente est fixée le 26 et **ne se réinitialise jamais** ;
  - chaque défieur n'a **qu'une seule chance**, contre le porteur du moment ;
  - la couronne change de main **uniquement si le défieur gagne** (nulle = le porteur la garde) ;
  - celui qui perd la couronne n'a pas de seconde chance, **sauf** le champion du 25 : **droit de revanche** le jeudi 31 après-midi contre le porteur du moment, s'il l'a perdue.
- **Jeudi 31 au soir : le Choc des Couronnes** = porteur de la couronne des Rois contre porteur de la couronne des Challengers.

### Cotisation et prix
- Cotisation proposée : 500 FCFA par joueur, payée avant le 6/12. Cagnotte affichée en toute transparence.
- 75 % reversés aux gagnants, 25 % de frais d'organisation (assumés et annoncés).
- Prix versés **le 31/12** :
  - porteur de la couronne des Rois le 31 : 30 % ;
  - porteur de la couronne des Challengers le 31 : 30 % ;
  - vainqueur du Choc des Couronnes : bonus de 15 %.
- Pas de prix en argent pour la meilleure progression ni pour un « exploit du mois » (retirés par Germain).

### Badges (table `achievements`)
- **Garder** : `first_game`, `first_win`, `full_week`, `five_wins`, `week_champion`, `surprise_knight`, `three_in_a_row`.
- **Retirer / désactiver** : `best_progress`, `first_climb` (basés sur les remontées de classement, plus pertinents avec les phases), `win_streak` (doublon de `three_in_a_row`), `beat_leader` (remplacé par Régicide).
  - ⚠️ des `player_achievements` existent déjà pour `win_streak` (1) → ne pas casser l'historique de novembre (désactiver plutôt que supprimer, ou migrer).
- **Créer** :
  - 🛡️ « A tenu tête au Roi » : nulle contre un porteur de couronne ;
  - 🗡️ « Régicide » : prendre une couronne ;
  - 🎟️ « Ticket d'or » : gagner un ticket ;
  - 👑 « Roi de Chess IR » : vainqueur du Tournoi des Rois le 25 ;
  - ⚔️ « Champion des Challengers » : vainqueur de la Coupe des Challengers le 25 ;
  - 🏳️ « Champions d'équipe » : les 5 joueurs de l'équipe championne (19/12) ;
  - 🔥 « Vainqueur du Choc » : vainqueur du match du 31.

## 6. Ce qu'il faut développer (par ordre de priorité)

**P0 — pour lundi 30/11 (la phase 1 démarre)**
1. Clôturer NOVEMBER CHALLENGE (`finished`) et sa semaine.
2. Créer le tournoi de décembre, inscrire les participants (cf. §4, valider XAVIER KODA avec Germain).
3. Note Chess IR : stockage (par participant) + calcul Elo après chaque match validé + valeur initiale.
4. Appariements de la phase 1 par note proche.
5. Vérifier que le classement affiché est celui du tournoi en cours.

**P1 — avant le 6-7/12**
6. Équipes : tables (`teams`, rattachement participant → équipe + rang), formation par chapeaux (aléatoire pour le chapeau 1, glouton ensuite), nom saisi par le capitaine/l'admin, statut cotisation.
7. Phase 2 : génération des rencontres équipe vs équipe (même rang, couleurs inversées en semaine B), classement des équipes.

**P2 — avant le 21/12**
8. Phases du tournoi (qualifications / équipes / tournois de Noël / couronnes) et lever la limite `rounds.number <= 3`.
9. Tableaux à élimination directe (Rois) avec aller-retour et départage ; rondes suisses + demies (Challengers).

**P3 — avant le 26/12**
10. Duels pour un ticket, file des défis, porteur de couronne, droit de revanche, Choc des Couronnes.
11. Nouveaux badges + désactivation des anciens.

## 7. Méthode de travail souhaitée
- Toute modification de schéma passe par une **migration** (Supabase), jamais en direct sur la prod sans relecture.
- Ne jamais supprimer de données de novembre (historique, badges).
- Demander à Germain avant toute décision non couverte par ce document.
