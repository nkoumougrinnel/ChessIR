import type { MatchResult, MatchStatus } from './scoring'

export type { MatchResult, MatchStatus }

export type AvatarColor = 'violet' | 'gold' | 'blue' | 'emerald' | 'rose' | 'cyan' | 'orange' | 'slate'

export interface Profile {
  id: string
  display_name: string
  chesscom_username: string | null
  declared_elo: number | null
  avatar_color: AvatarColor
  use_chesscom_avatar: boolean
  notify_challenge: boolean
  notify_reminder: boolean
  notify_live: boolean
  role: 'participant' | 'admin'
  is_super_admin: boolean
  is_active: boolean
  created_at: string
}

export interface Tournament {
  id: string
  name: string
  status: 'draft' | 'active' | 'finished'
  bye_points: 0 | 1 | 3
  chesscom_time_classes: TimeClass[]
  chesscom_rated_only: boolean
  timezone: string
  created_at: string
  started_at: string | null
  finished_at: string | null
  /** Phase de DECEMBER CROWN (les tournois précédents restent en « qualifications »). */
  phase: TournamentPhase
  /** L'organisateur a ouvert les inscriptions : les joueurs peuvent participer d'eux-mêmes. */
  registration_open: boolean
}

export type TournamentPhase = 'qualifications' | 'teams' | 'christmas' | 'crowns'

export interface Team {
  id: string
  tournament_id: string
  number: number
  name: string
  created_at: string
}

export interface Participant {
  id: string
  tournament_id: string
  profile_id: string
  /** pending : inscrit lui-même, hors tirage et hors classement tant que sa cotisation n'est pas vérifiée. */
  status: 'active' | 'suspended' | 'pending' | 'king'
  initial_elo: number | null
  joined_at: string
  /** Note Chess IR (Elo interne) ; vide pour les tournois antérieurs à décembre 2026. */
  rating: number | null
  rating_games: number
  team_id: string | null
  /** Semaine des équipes : son échiquier (1 = meilleure note de l'équipe). */
  team_rank: number | null
  fee_paid: boolean
  /** Tournois de Noël : compétition et tête de série. */
  christmas_event: 'kings' | 'princes' | 'challengers' | null
  christmas_seed: number | null
}

export interface Week {
  id: string
  tournament_id: string
  number: number
  start_date: string
  status: 'active' | 'closed'
  published_at: string
  closed_at: string | null
  /** 'teams' : la semaine des équipes (5 soirs, deux parties par échiquier). */
  kind: 'swiss' | 'teams' | 'christmas'
}

export interface Round {
  id: string
  week_id: string
  number: 1 | 2 | 3
  play_date: string
  /** Heure du match et limite, en minutes depuis minuit (fixées au tirage). */
  start_minutes: number
  deadline_minutes: number
}

export interface Match {
  id: string
  tournament_id: string
  round_id: string
  white_id: string
  black_id: string
  white_rank_at_draw: number | null
  black_rank_at_draw: number | null
  /** Notes Chess IR figées au tirage (verdict « exploit » de la Survie). */
  white_rating_at_draw: number | null
  black_rating_at_draw: number | null
  status: MatchStatus
  result: MatchResult | null
  declared_result: MatchResult | null
  declared_by: string | null
  declared_at: string | null
  declared_link: string | null
  validated_at: string | null
  chesscom_game_id: string | null
  declaration_source: 'manual' | 'chesscom' | null
  chesscom_checked_at: string | null
  /** Tournois de Noël : compétition, étape, manche et confrontation. */
  event: 'kings' | 'princes' | 'challengers' | 'clash' | 'survival' | null
  stage: 'qf' | 'sf' | 'final' | 'swiss' | 'semi' | 'placement' | 'tiebreak' | 'ticket' | 'challenge' | 'revenge' | 'clash' | 'rr' | 'third' | 'survival' | 'barrage' | 'duel' | 'team' | 'king' | null
  leg: number | null
  tie_key: string | null
}

export interface Bye {
  id: string
  round_id: string
  participant_id: string
  points: number
}

export interface MatchLog {
  id: string
  match_id: string
  action: 'declare' | 'confirm' | 'contest' | 'admin_set' | 'admin_unplayed' | 'admin_reset' | 'detect' | 'link_game' | 'unlink_game' | 'admin_postpone' | 'joker'
  result: MatchResult | null
  actor_id: string | null
  comment: string | null
  created_at: string
}

/** Ligne de la vue `participant_games` : un match vu par un joueur. */
export interface ParticipantGame {
  match_id: string
  tournament_id: string
  week_id: string
  week_number: number
  round_number: number
  play_date: string
  participant_id: string
  opponent_id: string
  color: 'white' | 'black'
  status: MatchStatus
  result: MatchResult | null
  declared_result: MatchResult | null
  declared_by: string | null
  own_rank_at_draw: number | null
  opponent_rank_at_draw: number | null
  outcome: 'W' | 'D' | 'L' | null
  points: number | null
  /** 'duel' pour un duel pour un masque : ni outcome ni points (ils ne comptent pas). */
  stage: Match['stage']
}

export interface StandingRow {
  participant_id: string
  tournament_id: string
  profile_id: string
  participant_status?: 'active' | 'suspended'
  played: number
  wins: number
  draws: number
  losses: number
  byes: number
  points: number
  buchholz?: number
  rank: number
  /** Note Chess IR (Elo interne), si le tournoi en utilise une. */
  rating?: number | null
  display_name: string
  avatar_color: AvatarColor
  chesscom_username: string | null
}

export interface WeekStandingRow extends StandingRow {
  week_id: string
  week_number: number
}

export interface Snapshot {
  week_id: string
  participant_id: string
  rank: number
  points: number
}

export interface Notification {
  id: string
  profile_id: string
  type: string
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

export interface Achievement {
  id: string
  code: string
  kind: 'distinction' | 'badge'
  name: string
  description: string
  icon: string
  sort_order: number
  /** Badge encore attribuable (les anciens désactivés restent visibles chez ceux qui les ont). */
  active: boolean
  /** Édition spéciale (ex. « dec2026 » pour DECEMBER CROWN) ; null = badge permanent. */
  edition: string | null
}

export interface PlayerAchievement {
  id: string
  participant_id: string
  achievement_id: string
  week_id: string | null
  match_id: string | null
  awarded_by: string | null
  note: string | null
  created_at: string
}

/* ----------------------------- Chess.com ----------------------------- */

export type TimeClass = 'rapid' | 'blitz' | 'bullet' | 'daily'

export interface CadenceRating {
  current: number | null
  best: number | null
  win: number
  loss: number
  draw: number
}

/** Données publiques Chess.com — jamais utilisées pour les points ni le classement. */
export interface ChesscomProfile {
  profile_id: string
  username: string
  player_id: number | null
  avatar_url: string | null
  url: string | null
  status: 'verified' | 'not_found' | 'error'
  ratings: Partial<Record<TimeClass, CadenceRating>>
  joined_at: string | null
  last_online: string | null
  fetched_at: string
  last_error: string | null
}

export interface ChesscomGame {
  id: string
  tournament_id: string
  match_id: string
  game_url: string
  end_time: string
  time_class: string
  time_control: string | null
  rated: boolean | null
  white_username: string
  black_username: string
  white_rating: number | null
  black_rating: number | null
  white_result: string
  black_result: string
  result_for_match: MatchResult | null
  colors_match: boolean
  time_class_ok: boolean
  confidence: 'certain' | 'uncertain'
  uncertainty_reason: string | null
  eco: string | null
  accuracies: { white?: number; black?: number } | null
  detected_at: string
}

/** Défi en deux temps (voir migration 20261122000008_challenges.sql). */
export interface MatchChallenge {
  id: string
  match_id: string
  challenger_id: string
  created_at: string
  expires_at: string
  accepted_at: string | null
  live_until: string | null
  ended_at: string | null
  end_reason: 'expired' | 'cancelled' | 'declared' | 'detected' | null
}
