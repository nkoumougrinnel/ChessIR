/**
 * Le podium, les prix et la fin de la saison (lot 5) : publier une fois quand tout est joué,
 * les 3 premiers, Le Régulier et Le Podium décernés, le meilleur de chaque distinction,
 * la Prime du Roi partagée ; le numéro lu par l'organisateur seul ; envoyer, confirmer, terminer.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** Une semaine commence un dimanche : le dimanche d'au moins 10 jours avant. */
function sundayBefore(days: number) {
  const d = new Date(Date.now() - days * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() - DAY)
  return dateOf(d.getTime())
}
const start = sundayBefore(10)
const day = (n: number) => dateOf(Date.parse(start) + n * DAY)

let adminU: TestUser, a: TestUser, b: TestUser, c: TestUser, d: TestUser, k: TestUser
let t: string
let week: string
let previousStart: string | null = null
const part = new Map<string, string>()
const P = (u: TestUser) => part.get(u.id)!

async function round(n: number) {
  return (await service.from('rounds').insert({ week_id: week, number: n, play_date: day(n) }).select('id').single()).data!.id as string
}
/** Un match déclaré par le gagnant (ou par les Blancs pour une nulle) et validé. */
async function played(r: string, white: TestUser, black: TestUser, result: string, stage: string | null = null) {
  const by = result === 'black_win' ? black : white
  await service.from('matches').insert({
    tournament_id: t, round_id: r, white_id: P(white), black_id: P(black), stage, status: 'validated', result,
    declared_result: result, declared_by: by.id, validated_at: new Date().toISOString(), white_rating_at_draw: 1500, black_rating_at_draw: 1500,
  })
}
async function codes(u: TestUser) {
  const rows = (await service.from('player_achievements').select('achievements(code)').eq('participant_id', P(u))).data! as unknown as Array<{ achievements: { code: string } }>
  return rows.map((r) => r.achievements.code).filter((x) => ['podium', 'regular'].includes(x)).sort()
}
async function grant(u: TestUser, code: string) {
  const id = (await service.from('achievements').select('id').eq('code', code).single()).data!.id
  await service.from('player_achievements').insert({ participant_id: P(u), achievement_id: id })
}
async function prizes() {
  return (await rpc(adminU.client, 'organizer_prizes', { p_tournament: t })) as Array<{ id: string; participant_id: string; kind: string; place: number | null; shares: number; number: string | null }>
}
const account = { p_operator: 'mtn', p_number: '6 99 00 00 01', p_name: 'Compte Test' }

beforeAll(async () => {
  await resetTournaments()
  previousStart = (await service.from('app_settings').select('value').eq('key', 'tokens_start').maybeSingle()).data?.value ?? null
  await service.from('app_settings').upsert({ key: 'tokens_start', value: start })
  adminU = await createUser('Admin Podium', { admin: true })
  ;[a, b, c, d, k] = await Promise.all(['Podium A', 'Podium B', 'Podium C', 'Podium D', 'Podium Roi'].map((n) => createUser(n)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier podium', p_bye_points: 3 })) as string
  await service.from('tournaments').update({ status: 'active', started_at: new Date().toISOString() }).eq('id', t)
  const { data } = await service.from('participants').insert([
    ...[a, b, c, d].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active', rating: 1500 })),
    { tournament_id: t, profile_id: k.id, status: 'king', rating: 1500 },
  ]).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: start }).select('id').single()).data!.id
  // A 2 victoires et 1 nulle, C 2 victoires, B 1 victoire, D 1 nulle. B perd un match par forfait.
  const r1 = await round(1), r2 = await round(2), r3 = await round(3), r4 = await round(4)
  await played(r1, a, b, 'white_win'); await played(r1, c, d, 'white_win')
  await played(r2, a, c, 'white_win'); await played(r2, b, d, 'white_win')
  await played(r3, a, d, 'draw')
  const forfeit = (await service.from('matches').insert({ tournament_id: t, round_id: r3, white_id: P(c), black_id: P(b) }).select('id').single()).data!.id
  await rpc(adminU.client, 'admin_resolve_match', { p_match: forfeit, p_action: 'set', p_result: 'white_win', p_comment: 'Forfait de B' })
  // Le Roi : C et D le battent.
  for (const [place, u] of [[2, c], [1, d]] as const) {
    await played(r4, u, k, 'white_win', 'king')
    const m = (await service.from('matches').select('id').eq('white_id', P(u)).eq('stage', 'king').single()).data!.id
    await service.from('king_bouts').insert({ match_id: m, tournament_id: t, place, starts_at: new Date().toISOString() })
  }
  await grant(a, 'series')
  await grant(c, 'series')
})

afterAll(async () => {
  await resetTournaments()
  if (previousStart) await service.from('app_settings').upsert({ key: 'tokens_start', value: previousStart })
  await deleteUsers([adminU, a, b, c, d, k])
})

describe('le podium', () => {
  it('se publie une fois, par l’organisateur, quand tout est joué', async () => {
    await expect(rpc(a.client, 'publish_podium', { p_tournament: t })).rejects.toThrow()
    const r = await round(5)
    const pending = (await service.from('matches').insert({ tournament_id: t, round_id: r, white_id: P(a), black_id: P(b) }).select('id').single()).data!.id
    await expect(rpc(adminU.client, 'publish_podium', { p_tournament: t })).rejects.toThrow(/1 matchs en attente/)
    await service.from('matches').delete().eq('id', pending)
    await service.from('rounds').delete().eq('id', r)
    await rpc(adminU.client, 'publish_podium', { p_tournament: t })
    await expect(rpc(adminU.client, 'publish_podium', { p_tournament: t })).rejects.toThrow(/déjà publié/)
  })

  it('donne les 3 places, la Prime du Roi partagée, Le Podium et Le Régulier', async () => {
    const z = await prizes()
    const places = z.filter((x) => x.kind === 'place').sort((x, y) => x.place! - y.place!).map((x) => x.participant_id)
    expect(places).toEqual([P(a), P(c), P(b)])
    const king = z.filter((x) => x.kind === 'king')
    expect(king.map((x) => x.participant_id).sort()).toEqual([P(c), P(d)].sort())
    expect(king.every((x) => x.shares === 2)).toBe(true)
    expect(await codes(a)).toEqual(['podium', 'regular'])
    expect(await codes(b)).toEqual(['podium'])
    expect(await codes(d)).toEqual(['regular'])
  })

  it('choisit le meilleur de chaque distinction', async () => {
    const { data } = await service.from('podium_winners').select('code, participant_id').eq('tournament_id', t)
    const winner = (code: string) => data!.find((x) => x.code === code)?.participant_id
    expect(winner('series')).toBe(P(a)) // 2 victoires de suite, contre 1 pour C
    expect(winner('regular')).toBe(P(a)) // le mieux classé des réguliers
    expect(winner('wall')).toBeUndefined()
  })

  it('le numéro : seul le primé le donne, seul l’organisateur le lit', async () => {
    await expect(rpc(k.client, 'save_prize_account', { p_tournament: t, ...account })).rejects.toThrow(/pas de prix/)
    await expect(rpc(a.client, 'save_prize_account', { p_tournament: t, ...account, p_number: '12345' })).rejects.toThrow()
    await rpc(a.client, 'save_prize_account', { p_tournament: t, ...account })
    expect((await a.client.from('prize_accounts').select('number')).data).toEqual([{ number: '699000001' }])
    expect((await b.client.from('prize_accounts').select('number')).data).toEqual([])
    await expect(rpc(a.client, 'organizer_prizes', { p_tournament: t })).rejects.toThrow()
    const z = await prizes()
    expect(z.find((x) => x.participant_id === P(a))!.number).toBe('699000001')
    expect(z.find((x) => x.participant_id === P(b))!.number).toBeNull()
    expect(await rpc(adminU.client, 'nudge_prize_numbers', { p_tournament: t })).toBe(3)
  })

  it('envoyer avec une référence, puis le joueur confirme', async () => {
    const z = await prizes()
    const forA = z.find((x) => x.participant_id === P(a))!.id
    const forB = z.find((x) => x.participant_id === P(b))!.id
    await expect(rpc(adminU.client, 'mark_prize_sent', { p_prize: forB, p_reference: 'REF' })).rejects.toThrow(/numéro/)
    await expect(rpc(adminU.client, 'mark_prize_sent', { p_prize: forA, p_reference: ' ' })).rejects.toThrow(/référence/)
    await rpc(adminU.client, 'mark_prize_sent', { p_prize: forA, p_reference: 'MP123' })
    await expect(rpc(a.client, 'save_prize_account', { p_tournament: t, ...account })).rejects.toThrow(/déjà envoyé/)
    const { data: n } = await service.from('notifications').select('title').eq('profile_id', a.id).order('created_at', { ascending: false }).limit(1)
    expect(n![0].title).toBe('Ton prix est envoyé')
    await expect(rpc(b.client, 'confirm_prize', { p_prize: forA })).rejects.toThrow()
    await rpc(a.client, 'confirm_prize', { p_prize: forA })
    expect((await a.client.from('prizes').select('received_at').eq('id', forA).single()).data!.received_at).not.toBeNull()
  })

  it('terminer la saison : tous les prix envoyés, puis les numéros sont effacés', async () => {
    await expect(rpc(adminU.client, 'end_season', { p_tournament: t })).rejects.toThrow(/tous les prix/)
    for (const u of [b, c, d]) await rpc(u.client, 'save_prize_account', { p_tournament: t, ...account })
    for (const z of (await prizes()).filter((x) => x.participant_id !== P(a)))
      await rpc(adminU.client, 'mark_prize_sent', { p_prize: z.id, p_reference: 'MP' })
    await expect(rpc(a.client, 'end_season', { p_tournament: t })).rejects.toThrow()
    await rpc(adminU.client, 'end_season', { p_tournament: t })
    expect((await service.from('tournaments').select('status').eq('id', t).single()).data!.status).toBe('finished')
    expect((await service.from('prize_accounts').select('profile_id').eq('tournament_id', t)).data).toEqual([])
  })
})
