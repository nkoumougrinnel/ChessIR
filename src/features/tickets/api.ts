/** Les tickets côté serveur : candidats d'un soir, tickets envoyés, envoi. */
import { supabase, unwrap } from '../../lib/supabase'
import { KIND_ORDER, type TicketKind } from './rules'

export interface Candidate {
  kind: TicketKind
  profile_id: string
  place: number | null
  wins: number
  played: number
  rank: number
  proposed: boolean
}

export interface SentTicket {
  kind: TicketKind
  profile_id: string
  wins: number
  played: number
  choose_until: string
}

export async function fetchCandidates(tournamentId: string, date: string): Promise<Candidate[]> {
  return unwrap(await supabase.rpc('ticket_candidates', { p_tournament: tournamentId, p_play_date: date })) as Candidate[]
}

export async function fetchSentTickets(tournamentId: string, date: string): Promise<SentTicket[]> {
  return unwrap(
    await supabase.from('tickets').select('kind, profile_id, wins, played, choose_until').eq('tournament_id', tournamentId).eq('play_date', date).in('kind', KIND_ORDER),
  ) as SentTicket[]
}

export async function sendTickets(tournamentId: string, date: string, profileIds: string[]): Promise<number> {
  return unwrap(await supabase.rpc('send_tickets', { p_tournament: tournamentId, p_play_date: date, p_profiles: profileIds })) as number
}

export interface MyTicket extends SentTicket {
  id: string
  play_date: string
  target_place: number | null
  target_profile: string | null
}

export interface Target {
  place: number
  profile_id: string
  available: boolean
  reason: 'self' | 'taken' | 'attacking' | null
}

export interface NightDuel {
  /** 'elected' et 'title' : les duels de fin de saison (élus, titres). */
  kind: TicketKind | 'elected' | 'title'
  attacker: string
  attacker_place: number | null
  target: string
  target_place: number
}

/** Mon ticket du prochain soir de duel (aujourd'hui ou plus tard), s'il y en a un. */
export async function fetchMyTicket(tournamentId: string, profileId: string, today: string): Promise<MyTicket | null> {
  const rows = unwrap(
    await supabase
      .from('tickets')
      .select('id, kind, profile_id, play_date, wins, played, choose_until, target_place, target_profile')
      .eq('tournament_id', tournamentId)
      .eq('profile_id', profileId)
      // Les duels de fin de saison (élus, titres) ont leurs propres écrans.
      .in('kind', KIND_ORDER)
      .gte('play_date', today)
      .order('play_date')
      .limit(1),
  ) as MyTicket[]
  return rows[0] ?? null
}

export async function fetchTargets(ticketId: string): Promise<Target[]> {
  return unwrap(await supabase.rpc('ticket_targets', { p_ticket: ticketId })) as Target[]
}

export async function chooseTicket(ticketId: string, place: number): Promise<void> {
  unwrap(await supabase.rpc('choose_ticket', { p_ticket: ticketId, p_place: place }))
}

export async function fetchNightDuels(tournamentId: string, date: string): Promise<NightDuel[]> {
  return unwrap(await supabase.rpc('night_duels', { p_tournament: tournamentId, p_date: date })) as NightDuel[]
}
