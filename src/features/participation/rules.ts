import { hourLabel, type Hours } from '../tonight/clock'

/** Règles de la saison de janvier 2027, telles qu'affichées dans l'app (texte de la maquette), à l'heure des matchs en cours. */
export const seasonRules = (hours: Hours): Array<{ title: string; text: string }> => [
  { title: 'Les matchs', text: `Dimanche, mardi et jeudi. Rendez-vous à ${hourLabel(hours.start)}, ou plus tôt si vous êtes prêts. Dernière limite : ${hourLabel(hours.deadline)}.` },
  { title: 'Les points', text: 'Victoire 3, nulle 1, défaite 0. Sans adversaire, tu reçois 3 points.' },
  { title: 'Le défi', text: 'Il dure 5 minutes. Sans réponse, il faut défier à nouveau.' },
  { title: 'La partie', text: 'Sur Chess.com, rapide et classée, avec la couleur indiquée. Sinon, elle ne compte pas.' },
  {
    title: 'Les 12 Ombres',
    text: 'Gagne au moins 2 de tes 3 derniers matchs pour espérer un ticket. Il sert à défier une Ombre, le mercredi ou le samedi.',
  },
  { title: 'Les titres', text: 'Tu bats une Ombre, tu prends sa place. Une nulle la laisse en place. Absente, elle perd son titre.' },
  { title: 'La triche', text: 'Le duel est annulé, et le fautif perd son titre ou son ticket.' },
  {
    title: 'La cotisation',
    text: '500 FCFA pour la saison. Joueur de décembre, tu as jusqu’au samedi 9. Nouveau joueur, tu paies avant ton premier match.',
  },
  { title: 'Ton numéro WhatsApp', text: 'Seuls ton adversaire, le temps du match, et l’organisateur le voient.' },
  { title: 'Un désaccord ?', text: 'L’organisateur tranche. Sa décision et sa raison sont visibles par les deux joueurs.' },
  { title: 'Le report', text: 'Un joker par mois, demandé avant 18 h. Le match passe au lendemain, à la même heure. Sans joker, l’organisateur décide.' },
  {
    title: 'Les jetons',
    text: 'Tu en gagnes en jouant. Ils servent à la boutique et aux mises, jamais à gagner un match, et ne se changent pas en argent.',
  },
  {
    title: 'La semaine des équipes',
    text: 'Du 17 au 23 janvier, 6 équipes se rencontrent toutes une fois, en blitz. Tu joues deux parties par soir contre le joueur du même échiquier. Personne en face : 3 points pour toi. Absent, tu perds tes deux parties.',
  },
  {
    title: 'Les points en équipe',
    text: '1 point par partie gagnée pour l’équipe, un demi par nulle. Pour toi, chaque soir compte comme un match : 3 points si tu gagnes les deux parties ou en gagnes une sur une nulle. À 1 – 1, une 3e partie décide tout de suite, avec les Blancs au moins bien noté : 3 points au gagnant, 1 chacun si elle est nulle.',
  },
  {
    title: 'L’élu',
    text: 'Après les équipes, chaque équipe vote entre ses deux Éveillés les mieux classés. L’élu défie une Ombre basse le dimanche 24. L’élu de l’équipe gagnante est servi en premier.',
  },
  {
    title: 'La dernière semaine',
    text: 'Deux matchs du classement général pour tous, mardi 26 et jeudi 28. Mercredi 27, les Ombres basses défient les hautes.',
  },
  {
    title: 'Le Roi',
    text: 'Du 29 au 31, il affronte les 12 Ombres, de la 12e à la 1re. Une partie de blitz de 5 minutes, l’Ombre a les Blancs. Celles qui le battent se partagent la Prime du Roi. Personne ne perd son titre.',
  },
]
