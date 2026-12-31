/** Le vote de l'élu : lire l'état du vote, voter, dépouiller (le serveur décide de tout). */
import { supabase, unwrap } from '../../lib/supabase'
import type { Candidate, Elected, Turnout } from './rules'

export async function fetchElection(tournamentId: string) {
  const [window, candidates, turnout, mine, elected] = await Promise.all([
    supabase.rpc('election_window', { p_tournament: tournamentId }),
    supabase.rpc('election_candidates', { p_tournament: tournamentId }),
    supabase.rpc('election_turnout', { p_tournament: tournamentId }),
    supabase.from('election_votes').select('candidate_id').eq('tournament_id', tournamentId).maybeSingle(),
    supabase.from('elected').select('team_number, profile_id, votes, voters, by_default').eq('tournament_id', tournamentId).order('team_number'),
  ])
  type Window = { opens: string | null; closes: string | null }
  const raw = unwrap(window) as Window | Window[]
  const w = Array.isArray(raw) ? raw[0] : raw
  return {
    opens: w?.opens ?? null,
    closes: w?.closes ?? null,
    candidates: unwrap(candidates) as Candidate[],
    turnout: unwrap(turnout) as Turnout[],
    myVote: (unwrap(mine) as { candidate_id: string } | null)?.candidate_id ?? null,
    elected: unwrap(elected) as Elected[],
  }
}

export async function castVote(tournamentId: string, candidate: string): Promise<void> {
  unwrap(await supabase.rpc('cast_vote', { p_tournament: tournamentId, p_candidate: candidate }))
}

/** Après midi : le dépouillement, une seule fois (sans effet avant, ou s'il est déjà fait). */
export async function settleElection(tournamentId: string): Promise<void> {
  unwrap(await supabase.rpc('settle_election', { p_tournament: tournamentId }))
}

/** Organisateur : prévient ceux qui n'ont pas encore voté ; renvoie leur nombre. */
export async function nudgeVoters(tournamentId: string): Promise<number> {
  return unwrap(await supabase.rpc('nudge_voters', { p_tournament: tournamentId })) as number
}

/** Organisateur : qui passe, dans les équipes où tous les votants ont voté. */
export async function fetchLeaders(tournamentId: string): Promise<Array<{ team_number: number; profile_id: string }>> {
  return unwrap(await supabase.rpc('election_leaders', { p_tournament: tournamentId })) as Array<{ team_number: number; profile_id: string }>
}
