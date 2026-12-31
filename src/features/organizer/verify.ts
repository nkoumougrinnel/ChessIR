/**
 * « Vérifier les calculs » : refait le classement à partir des seuls matchs validés
 * et des exemptions, puis signale chaque écart avec le classement officiel. Fonction pure.
 */
import { computeStandings, type ScoringBye, type ScoringMatch } from '../../lib/scoring'

const COMPARED = ['points', 'played', 'wins', 'draws', 'losses', 'byes'] as const
const LABEL: Record<(typeof COMPARED)[number], string> = {
  points: 'points',
  played: 'matchs joués',
  wins: 'victoires',
  draws: 'nulles',
  losses: 'défaites',
  byes: 'exemptions',
}

type Official = { participant_id: string } & Record<(typeof COMPARED)[number], number>

/** Les écarts en phrases (« Ricko : 7 points au lieu de 9 »), vide si tout concorde. Les suspendus sont ignorés. */
export function standingsDiffs(
  players: Array<{ id: string; name: string; suspended: boolean }>,
  matches: ScoringMatch[],
  byes: ScoringBye[],
  official: Official[],
): string[] {
  const recomputed = computeStandings(players, matches, byes)
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '?'
  const diffs: string[] = []
  for (const r of recomputed) {
    if (players.find((p) => p.id === r.participant_id)?.suspended) continue
    const s = official.find((x) => x.participant_id === r.participant_id)
    if (!s) {
      diffs.push(`${nameOf(r.participant_id)} manque au classement`)
      continue
    }
    for (const k of COMPARED) if (s[k] !== r[k]) diffs.push(`${nameOf(r.participant_id)} : ${s[k]} ${LABEL[k]} au lieu de ${r[k]}`)
  }
  return diffs
}
