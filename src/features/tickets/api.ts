/** Les tickets côté serveur : candidats d'un soir, tickets envoyés, envoi. */
import { supabase, unwrap } from '../../lib/supabase'
import type { TicketKind } from './rules'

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
    await supabase.from('tickets').select('kind, profile_id, wins, played, choose_until').eq('tournament_id', tournamentId).eq('play_date', date),
  ) as SentTicket[]
}

export async function sendTickets(tournamentId: string, date: string, profileIds: string[]): Promise<number> {
  return unwrap(await supabase.rpc('send_tickets', { p_tournament: tournamentId, p_play_date: date, p_profiles: profileIds })) as number
}
