import { describe, expect, it } from 'vitest'
import { freeAccounts, matchesSearch, shadowTitle } from '../src/features/organizer/players'
import { standingsDiffs } from '../src/features/organizer/verify'
import { gameLabel, isGroupLink } from '../src/features/organizer/season'
import { hourLabel } from '../src/features/tonight/clock'
import { decisionLine, playerDecisionLine } from '../src/features/organizer/decisions'

describe('organisateur, les joueurs', () => {
  it('donne le titre de chacun', () => {
    expect(shadowTitle(7)).toBe('7e Ombre')
    expect(shadowTitle(1)).toBe('1re Ombre')
    expect(shadowTitle(0)).toBe('Roi')
    expect(shadowTitle(null)).toBe('Éveillé')
  })
  it('cherche sans accents ni majuscules', () => {
    expect(matchesSearch('Évijo30', 'evi')).toBe(true)
    expect(matchesSearch('De Ben', ' de b')).toBe(true)
    expect(matchesSearch('Ricko', 'jovan')).toBe(false)
  })
  it('liste les comptes pas encore inscrits', () => {
    const p = (id: string, display_name: string, role: 'participant' | 'admin' = 'participant', is_active = true) => ({ id, display_name, role, is_active })
    const all = [p('a', 'Zoé'), p('b', 'Ange'), p('c', 'Germain', 'admin'), p('d', 'Inactif', 'participant', false), p('e', 'Inscrit')]
    expect(freeAccounts(all, new Set(['e'])).map((x) => x.id)).toEqual(['b', 'a'])
  })
})

describe('vérifier les calculs', () => {
  const players = [
    { id: 'a', name: 'Ricko', suspended: false },
    { id: 'b', name: 'Jovan', suspended: false },
    { id: 'c', name: 'Parti', suspended: true },
  ]
  const matches = [{ white_id: 'a', black_id: 'b', status: 'validated' as const, result: 'white_win' as const }]
  const row = (participant_id: string, points: number, wins: number, losses: number) => ({ participant_id, points, played: 1, wins, draws: 0, losses, byes: 0 })
  it('ne signale rien quand tout concorde', () => {
    expect(standingsDiffs(players, matches, [], [row('a', 3, 1, 0), row('b', 0, 0, 1)])).toEqual([])
  })
  it('signale chaque écart et chaque absent, sauf les suspendus', () => {
    expect(standingsDiffs(players, matches, [], [row('a', 1, 1, 0)])).toEqual(['Ricko : 1 points au lieu de 3', 'Jovan manque au classement'])
  })
})

describe('la saison en une ligne', () => {
  it('dit la partie, l’heure et le lien du groupe', () => {
    expect(gameLabel(['rapid'], true)).toBe('Rapide, classée')
    expect(gameLabel(['rapid', 'blitz'], false)).toBe('Rapide ou Blitz')
    expect(hourLabel(22 * 60)).toBe('22 h')
    expect(hourLabel(22 * 60 + 45)).toBe('22 h 45')
    expect(isGroupLink('https://chat.whatsapp.com/AbC123xyz9')).toBe(true)
    expect(isGroupLink('https://example.com/x')).toBe(false)
  })
})

describe('les décisions', () => {
  const c = { white: 'Ricko', black: 'Jovan', playWeekday: 'vendredi', hadResult: true }
  it('dit chaque décision avec sa raison', () => {
    expect(decisionLine({ action: 'admin_set', result: 'draw', comment: 'Erreur de déclaration.' }, c)).toEqual({
      title: 'Résultat corrigé',
      body: 'Ricko contre Jovan, nulle. Erreur de déclaration.',
    })
    expect(decisionLine({ action: 'admin_set', result: 'black_win', comment: null }, { ...c, hadResult: false })).toEqual({
      title: 'Résultat fixé',
      body: 'Ricko contre Jovan, victoire de Jovan.',
    })
    expect(decisionLine({ action: 'admin_postpone', result: null, comment: 'Coupure de courant.' }, c).title).toBe('Match reporté à vendredi')
  })
})

describe('les décisions sur un joueur', () => {
  it('dit la suspension, le retour et le pseudo', () => {
    expect(playerDecisionLine({ kind: 'suspend', comment: 'Absent.', detail: '7' }, 'Ricko', 'le Poison')).toEqual({
      title: 'Participation suspendue',
      body: 'Ricko, perd le Poison. Absent.',
    })
    expect(playerDecisionLine({ kind: 'reinstate', comment: null, detail: null }, 'Ricko').body).toBe('Ricko revient au tirage.')
    expect(playerDecisionLine({ kind: 'chesscom_username', comment: 'Compte fermé.', detail: 'old' }, 'Ricko').body).toBe('Ricko, ancien pseudo old. Compte fermé.')
  })
})
