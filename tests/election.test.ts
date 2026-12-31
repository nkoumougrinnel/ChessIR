import { describe, expect, it } from 'vitest'
import { electionPhase, teamCandidates, voteRole, votesLabel } from '../src/features/election/rules'

const OPENS = '2027-01-22T23:00:00Z'
const CLOSES = '2027-01-24T11:00:00Z'
const cands = [
  { team_number: 2, profile_id: 'B', seat: 2 },
  { team_number: 2, profile_id: 'A', seat: 1 },
  { team_number: 3, profile_id: 'C', seat: 1 },
]

describe('le vote de l’élu', () => {
  it('suit les heures du vote, puis le dépouillement', () => {
    expect(electionPhase(Date.parse(OPENS) - 1, OPENS, CLOSES, [])).toBe('before')
    expect(electionPhase(Date.parse(OPENS), OPENS, CLOSES, [])).toBe('open')
    expect(electionPhase(Date.parse(CLOSES), OPENS, CLOSES, [])).toBe('counting')
    expect(electionPhase(Date.parse(CLOSES), OPENS, CLOSES, [{ team_number: 2, profile_id: 'A', votes: 1, voters: 2, by_default: false }])).toBe('done')
    expect(electionPhase(0, null, null, [])).toBe('none')
  })

  it('candidat, votant ou rien', () => {
    expect(voteRole('A', 2, cands)).toBe('candidate')
    expect(voteRole('X', 2, cands)).toBe('voter')
    expect(voteRole('X', 6, cands)).toBe('none')
    expect(voteRole('X', null, cands)).toBe('none')
    expect(teamCandidates(2, cands).map((c) => c.profile_id)).toEqual(['A', 'B'])
    expect(votesLabel(0, 2)).toBe('0 vote sur 2')
    expect(votesLabel(2, 2)).toBe('2 votes sur 2')
  })
})
