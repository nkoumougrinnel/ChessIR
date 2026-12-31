import { describe, expect, it } from 'vitest'
import { boardWinner, legsLeft, liveScore, playedPoints, pts, teamMoment, theTeam, type MomentInput } from '../src/features/teams/night'
import type { BoardLeg, MeetingBoard } from '../src/features/teams/rules'

const NIGHTS = ['2027-01-17', '2027-01-19', '2027-01-20', '2027-01-22', '2027-01-23']
const base: MomentInput = { date: '2027-01-17', nights: NIGHTS, myLegs: [], bye: false, meetingFinished: false, lastNightFinished: false }
const L = (result: BoardLeg['result'], homeWhite: boolean): BoardLeg => ({ result, homeWhite })
const board = (legs: MeetingBoard['legs'], home: string | null = 'A', away: string | null = 'B'): MeetingBoard & { legIds: [string | null, string | null, string | null] } => ({
  board: 1, home, away, legs, legIds: legs.map((l) => (l ? 'id' : null)) as [string | null, string | null, string | null],
})

describe('teamMoment', () => {
  it('avant, entre et après les soirs', () => {
    expect(teamMoment({ ...base, date: '2027-01-16' })).toBe('announce')
    expect(teamMoment({ ...base, date: '2027-01-18' })).toBe('rest')
    expect(teamMoment({ ...base, date: '2027-01-24' })).toBe('week-done')
    expect(teamMoment({ ...base, date: '2027-01-23', lastNightFinished: true, myLegs: [{ status: 'validated' }] })).toBe('week-done')
  })

  it('un soir de rencontre : exempt, partie à jouer, échiquier décidé, rencontre finie', () => {
    expect(teamMoment({ ...base, bye: true })).toBe('bye')
    expect(teamMoment({ ...base, myLegs: [{ status: 'validated' }, { status: 'pending' }] })).toBe('leg')
    expect(teamMoment({ ...base, myLegs: [{ status: 'validated' }, { status: 'validated' }] })).toBe('board-done')
    expect(teamMoment({ ...base, myLegs: [{ status: 'validated' }, { status: 'unplayed' }], meetingFinished: true })).toBe('meeting-done')
  })
})

describe('score en direct', () => {
  it('compte les parties validées, 1 – 1 pour un échiquier vide', () => {
    expect(playedPoints(board([L('white_win', true), L(null, false), null]))).toEqual({ home: 1, away: 0 })
    expect(playedPoints(board([null, null, null], 'A', null))).toEqual({ home: 1, away: 1 })
    expect(liveScore({ boards: [board([L('draw', true), L('white_win', false), null]), board([null, null, null], null, 'C')] })).toEqual({ home: 1.5, away: 2.5 })
  })

  it('le gagnant de l’échiquier au général, et les parties qui restent', () => {
    expect(boardWinner(board([L('white_win', true), L('black_win', false), null]))).toBe('home')
    expect(boardWinner(board([L('white_win', true), L('white_win', false), null]))).toBeNull()
    expect(boardWinner(board([L('white_win', true), L('white_win', false), L('draw', true)]))).toBe('tie')
    expect(boardWinner(board([null, null, null], null, 'C'))).toBe('away')
    expect(legsLeft({ boards: [board([L('white_win', true), L(null, false), null])] })).toBe(1)
  })
})

describe('les mots', () => {
  it('articles et virgules', () => {
    expect(theTeam(1)).toMatch(/^(la|le|l’) /)
    expect(theTeam(1, true)).toMatch(/^(La|Le|L’) /)
    expect(pts(3.5)).toBe('3,5')
  })
})
