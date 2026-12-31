/**
 * Le vote de l'élu, vu par un joueur : où en est le vote, et ce que je peux y faire.
 * Fonctions pures, testées dans tests/election.test.ts. Le serveur vérifie tout.
 */
export interface Candidate {
  team_number: number
  profile_id: string
  /** 1 : le mieux classé des deux. */
  seat: number
}
export interface Turnout {
  team_number: number
  cast_votes: number
  voters: number
}
export interface Elected {
  team_number: number
  profile_id: string
  votes: number
  voters: number
  by_default: boolean
}

export type ElectionPhase = 'none' | 'before' | 'open' | 'counting' | 'done'

/** Avant l'ouverture, pendant le vote, après midi en attendant le dépouillement, puis fini. */
export function electionPhase(now: number, opens: string | null, closes: string | null, elected: Elected[]): ElectionPhase {
  if (!opens || !closes) return 'none'
  if (now < Date.parse(opens)) return 'before'
  if (now < Date.parse(closes)) return 'open'
  return elected.length > 0 ? 'done' : 'counting'
}

export type MyVoteRole = 'candidate' | 'voter' | 'none'

/** Candidat (je ne vote pas), votant de mon équipe, ou ni l'un ni l'autre (pas d'équipe, pas de candidat). */
export function voteRole(me: string | undefined, team: number | null, candidates: Candidate[]): MyVoteRole {
  if (!me || team === null) return 'none'
  if (candidates.some((c) => c.profile_id === me)) return 'candidate'
  return candidates.some((c) => c.team_number === team) ? 'voter' : 'none'
}

/** Les candidats de mon équipe, le mieux classé d'abord. */
export const teamCandidates = (team: number | null, candidates: Candidate[]) =>
  candidates.filter((c) => c.team_number === team).sort((a, b) => a.seat - b.seat)

/** « 2 votes sur 2 », « 0 vote sur 2 ». */
export const votesLabel = (n: number, of: number) => `${n} vote${n > 1 ? 's' : ''} sur ${of}`
