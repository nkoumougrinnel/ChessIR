/**
 * Distinctions de janvier : Le Tombeur, La Série, L'Ascension, Le Mur,
 * décernées au résultat validé ; Fair-play seulement par l'organisateur.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function nextSunday() {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() + DAY)
  return dateOf(d.getTime())
}
const sunday = nextSunday()
const day = (n: number) => dateOf(Date.parse(sunday) + n * DAY)

let adminU: TestUser, a: TestUser, b: TestUser
let january: string
let week: string
let previousStart: string | null = null
let roundNumber = 0
const part = new Map<string, string>()

async function decide(white: TestUser, black: TestUser, result: string, stage: string | null = null) {
  const round = (await service.from('rounds').insert({ week_id: week, number: ++roundNumber, play_date: day(roundNumber) }).select('id').single()).data!.id
  const id = (await service.from('matches').insert({ tournament_id: january, round_id: round, white_id: part.get(white.id), black_id: part.get(black.id), stage }).select('id').single()).data!.id
  await rpc(adminU.client, 'admin_resolve_match', { p_match: id, p_action: 'set', p_result: result, p_comment: 'Test' })
}
async function codes(u: TestUser) {
  const rows = (await service.from('player_achievements').select('achievements(code, edition)').eq('participant_id', part.get(u.id))).data! as unknown as Array<{ achievements: { code: string; edition: string | null } }>
  return rows.map((r) => r.achievements).filter((x) => x.edition === 'jan2027' || x.code === 'fair_play').map((x) => x.code).sort()
}

beforeAll(async () => {
  await resetTournaments()
  previousStart = (await service.from('app_settings').select('value').eq('key', 'tokens_start').maybeSingle()).data?.value ?? null
  await service.from('app_settings').upsert({ key: 'tokens_start', value: sunday })
  adminU = await createUser('Admin Distinctions', { admin: true })
  ;[a, b] = await Promise.all(['Distinction A', 'Distinction B'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier distinctions', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([
    { tournament_id: january, profile_id: a.id, status: 'active', rating: 800 },
    { tournament_id: january, profile_id: b.id, status: 'active', rating: 1050 },
  ]).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: sunday }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  if (previousStart) await service.from('app_settings').upsert({ key: 'tokens_start', value: previousStart })
  await deleteUsers([adminU, a, b])
})

describe('distinctions de janvier', () => {
  it('Le Tombeur : battre un joueur noté 200 de plus', async () => {
    await decide(a, b, 'white_win')
    expect(await codes(a)).toEqual(['slayer'])
    expect(await codes(b)).toEqual([])
  })

  it('La Série : 5 victoires de suite ; les duels ne comptent pas', async () => {
    for (let i = 0; i < 3; i++) await decide(b, a, 'black_win')
    await decide(a, b, 'white_win', 'duel')
    expect(await codes(a)).not.toContain('series')
    await decide(a, b, 'white_win')
    expect(await codes(a)).toContain('series')
  })

  it('L’Ascension : +50 depuis le premier match du mois', async () => {
    await service.from('participants').update({ rating: 860 }).eq('id', part.get(a.id))
    await decide(b, a, 'draw')
    expect(await codes(a)).toContain('ascent')
  })

  it('Le Mur : garder son masque 3 fois en duel (victoire ou nulle)', async () => {
    await decide(a, b, 'black_win', 'duel')
    await decide(a, b, 'draw', 'duel')
    expect(await codes(b)).not.toContain('wall')
    await decide(a, b, 'black_win', 'duel')
    expect(await codes(b)).toContain('wall')
  })

  it('Fair-play : seulement par l’organisateur, et il peut la retirer', async () => {
    await expect(rpc(a.client, 'admin_award', { p_participant: part.get(b.id), p_code: 'fair_play', p_week: null, p_note: 'Beau geste' })).rejects.toThrow()
    await rpc(adminU.client, 'admin_award', { p_participant: part.get(b.id), p_code: 'fair_play', p_week: null, p_note: 'Beau geste' })
    expect(await codes(b)).toEqual(['fair_play', 'wall'])
  })
})
