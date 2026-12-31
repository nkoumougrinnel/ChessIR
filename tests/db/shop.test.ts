/**
 * La boutique (un article par mois, payé en jetons) et le joker de report.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Un fuseau où il est `hour` heures en ce moment, et la date du jour là-bas. */
function zoneAt(hour: number) {
  let offset = hour - new Date().getUTCHours()
  if (offset < -12) offset += 24
  if (offset > 14) offset -= 24
  const tz = offset >= 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`
  return { tz, today: new Date(Date.now() + offset * HOUR).toISOString().slice(0, 10) }
}
const sundayOnOrBefore = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`)
  return new Date(d.getTime() - d.getUTCDay() * DAY).toISOString().slice(0, 10)
}
const plusDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)

let adminU: TestUser, a: TestUser, b: TestUser
let january: string
const part = new Map<string, string>()
let roundNumber = 0
const balance = (u: TestUser) => rpc(u.client, 'my_tokens', {}) as Promise<number>

async function matchOn(date: string) {
  const start = sundayOnOrBefore(date)
  const weeks = (await service.from('weeks').select('id, start_date').eq('tournament_id', january)).data!
  let week = weeks.find((w) => w.start_date === start)?.id
  for (const [i, s] of [start, plusDays(start, 7)].entries()) {
    if (weeks.some((w) => w.start_date === s)) continue
    const { data, error } = await service.from('weeks').insert({ tournament_id: january, number: weeks.length + i + 1, start_date: s, status: s === start ? 'active' : 'closed' }).select('id').single()
    if (error) throw error
    const id = data.id
    if (s === start) week = id
  }
  const { data: r, error } = await service.from('rounds').insert({ week_id: week, number: ++roundNumber, play_date: date }).select('id').single()
  if (error) throw error
  const round = r.id
  return (await service.from('matches').insert({ tournament_id: january, round_id: round, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id as string
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Boutique', { admin: true })
  ;[a, b] = await Promise.all(['Client A', 'Client B'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier boutique', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  await service.from('token_moves').insert({ profile_id: a.id, amount: 40, reason: 'win', label: 'Test' })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, a, b])
})

describe('boutique', () => {
  it('vend un article une fois par mois et débite son prix', async () => {
    await rpc(a.client, 'buy_item', { p_item: 'frame' })
    expect(await balance(a)).toBe(32)
    await expect(rpc(a.client, 'buy_item', { p_item: 'frame' })).rejects.toThrow(/déjà cet article/)
    await expect(rpc(b.client, 'buy_item', { p_item: 'phrase', p_variant: 'Salut' })).rejects.toThrow(/manque 6/)
    const move = (await service.from('token_moves').select('amount, label').eq('profile_id', a.id).eq('reason', 'purchase')).data!
    expect(move).toEqual([{ amount: -8, label: 'Boutique, cadre de photo' }])
  })

  it('vérifie la phrase et le décor, et laisse l’organisateur retirer une phrase', async () => {
    await expect(rpc(a.client, 'buy_item', { p_item: 'phrase', p_variant: 'x'.repeat(41) })).rejects.toThrow(/40 lettres/)
    await expect(rpc(a.client, 'buy_item', { p_item: 'poster', p_variant: 'pluie' })).rejects.toThrow(/décor/)
    await rpc(a.client, 'buy_item', { p_item: 'phrase', p_variant: '  Révise tes ouvertures  ' })
    const seen = (await rpc(b.client, 'month_cosmetics', {})) as Array<{ profile_id: string; item: string; variant: string | null }>
    expect(seen.filter((c) => c.profile_id === a.id).map((c) => [c.item, c.variant]).sort()).toEqual([['frame', null], ['phrase', 'Révise tes ouvertures']])
    const phrase = ((await rpc(adminU.client, 'month_phrases', {})) as Array<{ id: string; profile_id: string }>).find((p) => p.profile_id === a.id)!
    await expect(rpc(a.client, 'remove_phrase', { p_purchase: phrase.id })).rejects.toThrow()
    await rpc(adminU.client, 'remove_phrase', { p_purchase: phrase.id })
    const after = (await rpc(b.client, 'month_cosmetics', {})) as Array<{ profile_id: string; item: string }>
    expect(after.filter((c) => c.profile_id === a.id).map((c) => c.item)).toEqual(['frame'])
  })
})

describe('joker de report', () => {
  it('refuse sans joker, puis reporte au lendemain avant 18 h et prévient l’adversaire', async () => {
    const { tz, today } = zoneAt(10)
    await service.from('tournaments').update({ timezone: tz }).eq('id', january)
    const m = await matchOn(today)
    await expect(rpc(a.client, 'use_joker', { p_match: m })).rejects.toThrow(/pas de joker/)
    await rpc(a.client, 'buy_item', { p_item: 'joker' })
    expect(await rpc(a.client, 'use_joker', { p_match: m })).toBe(plusDays(today, 1))
    const n = (await service.from('notifications').select('body').eq('profile_id', b.id).eq('type', 'draw_published')).data!
    expect(n).toEqual([{ body: 'Client A a utilisé son joker : votre match se joue demain à 22 h.' }])
    const log = (await service.from('match_results').select('action').eq('match_id', m)).data!
    expect(log).toEqual([{ action: 'joker' }])
  })

  it('ne sert qu’une fois par mois, et pas après 18 h', async () => {
    const late = zoneAt(19)
    await service.from('tournaments').update({ timezone: late.tz }).eq('id', january)
    await service.from('shop_purchases').update({ used_at: null }).eq('profile_id', a.id).eq('item', 'joker')
    const m = await matchOn(late.today)
    await expect(rpc(a.client, 'use_joker', { p_match: m })).rejects.toThrow(/avant 18 h/)
    const early = zoneAt(9)
    await service.from('tournaments').update({ timezone: early.tz }).eq('id', january)
    await service.from('shop_purchases').update({ used_at: new Date().toISOString() }).eq('profile_id', a.id).eq('item', 'joker')
    const m2 = await matchOn(early.today)
    await expect(rpc(a.client, 'use_joker', { p_match: m2 })).rejects.toThrow(/déjà utilisé/)
  })
})
