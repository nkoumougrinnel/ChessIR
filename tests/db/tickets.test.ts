/**
 * Les tickets pour un duel : l'app propose les candidats d'un soir
 * (ticket_candidates), l'organisateur envoie (send_tickets). Un joueur ne
 * voit que son ticket.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const WEDNESDAY = 3
const SATURDAY = 6

/** Le prochain jour de la semaine donné, au moins dans 2 jours (jamais passé). */
function next(dow: number) {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== dow) d.setTime(d.getTime() + DAY)
  return d.toISOString().slice(0, 10)
}
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10)

let adminU: TestUser
let filler: TestUser
const p: Record<string, TestUser> = {}
let january: string
const partOf = new Map<string, string>()
const wednesday = next(WEDNESDAY)
const saturday = next(SATURDAY)
const users = () => [adminU, filler, ...Object.values(p)]

/** Place d'Ombre (null = Éveillé) et résultats des 3 derniers matchs (V = victoire). */
const SETUP: Record<string, { place: number | null; form: string }> = {
  low1: { place: 10, form: 'VVV' },
  low2: { place: 11, form: 'VDV' },
  low3: { place: 12, form: 'VVD' }, // a eu un ticket la semaine d'avant
  target: { place: 8, form: 'DDD' },
  high: { place: 2, form: 'VVV' },
  almostHigh: { place: 4, form: 'VVD' }, // 2 victoires suffisent aussi pour viser une haute
  border: { place: 7, form: 'VVV' },
  awake: { place: null, form: 'DVV' },
  awakeWeak: { place: null, form: 'DDV' },
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Tickets', { admin: true })
  filler = await createUser('Adversaire Tickets')
  for (const name of Object.keys(SETUP)) p[name] = await createUser(`Ticket ${name}`)
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier tickets', p_bye_points: 3 })) as string
  const everyone = [filler, ...Object.values(p)]
  const { data: parts, error } = await service
    .from('participants')
    .insert(everyone.map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' })))
    .select('id, profile_id')
  if (error) throw error
  for (const row of parts!) partOf.set(row.profile_id, row.id)
  // L'adversaire de tous ces matchs tient la 1re place, qui ne reçoit jamais de ticket :
  // il gagne souvent, il ne doit pas devenir candidat.
  await service.from('shadows').insert([
    { tournament_id: january, place: 1, profile_id: filler.id },
    ...Object.entries(SETUP)
      .filter(([, s]) => s.place !== null)
      .map(([name, s]) => ({ tournament_id: january, place: s.place, profile_id: p[name].id })),
  ])
  // Trois tours avant le mercredi, chacun contre le même adversaire.
  const { data: week } = await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: shift(wednesday, -10) }).select('id').single()
  for (let i = 0; i < 3; i++) {
    const { data: round } = await service.from('rounds').insert({ week_id: week!.id, number: i + 1, play_date: shift(wednesday, -10 + 2 * i) }).select('id').single()
    const rows = Object.entries(SETUP).map(([name, s]) => ({
      tournament_id: january,
      round_id: round!.id,
      white_id: partOf.get(p[name].id),
      black_id: partOf.get(filler.id),
      status: 'validated',
      result: s.form[i] === 'V' ? 'white_win' : 'black_win',
      validated_at: new Date().toISOString(),
    }))
    const { error: e } = await service.from('matches').insert(rows)
    if (e) throw e
  }
  // low3 a eu un ticket la semaine d'avant.
  await service.from('tickets').insert({
    tournament_id: january, play_date: shift(wednesday, -7), kind: 'inter_low', profile_id: p.low3.id,
    wins: 2, played: 3, choose_until: new Date().toISOString(),
  })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

type Candidate = { kind: string; profile_id: string; rank: number; proposed: boolean; wins: number }
const candidates = async (date: string) => (await rpc(adminU.client, 'ticket_candidates', { p_tournament: january, p_play_date: date })) as Candidate[]
const proposedOf = (rows: Candidate[], kind: string) => rows.filter((r) => r.kind === kind && r.proposed).map((r) => r.profile_id)

describe('tickets', () => {
  it('propose par type selon la place, les victoires puis le ticket de la semaine d’avant', async () => {
    const wed = await candidates(wednesday)
    expect(proposedOf(wed, 'inter_low')).toEqual([p.low1.id, p.low2.id])
    expect(wed.find((r) => r.profile_id === p.low3.id)).toMatchObject({ proposed: false, rank: 3 })
    expect(proposedOf(wed, 'inter_high')).toEqual([p.high.id])
    // 2 victoires suffisent pour viser une haute ; avec un seul ticket, celui qui en a 3 passe devant.
    expect(wed.find((r) => r.profile_id === p.almostHigh.id)).toMatchObject({ kind: 'inter_high', proposed: false, rank: 2 })
    expect(wed.some((r) => r.profile_id === p.target.id)).toBe(false)
    expect(wed.some((r) => r.kind === 'border' || r.kind === 'awake')).toBe(false)

    const sat = await candidates(saturday)
    expect(proposedOf(sat, 'border')).toEqual([p.border.id])
    expect(proposedOf(sat, 'awake')).toEqual([p.awake.id])
  })

  it('reste réservé à l’organisateur, et seulement le mercredi ou le samedi', async () => {
    await expect(rpc(p.low1.client, 'ticket_candidates', { p_tournament: january, p_play_date: wednesday })).rejects.toThrow()
    await expect(rpc(adminU.client, 'ticket_candidates', { p_tournament: january, p_play_date: shift(wednesday, 1) })).rejects.toThrow(/mercredi ou le samedi/)
  })

  it('refuse un joueur sans droit ou un type trop rempli', async () => {
    const send = (ids: string[]) => rpc(adminU.client, 'send_tickets', { p_tournament: january, p_play_date: wednesday, p_profiles: ids })
    await expect(send([p.target.id])).rejects.toThrow(/pas droit/)
    await expect(send([p.low1.id, p.low2.id, p.low3.id])).rejects.toThrow(/Trop de tickets/)
    await expect(rpc(p.high.client, 'send_tickets', { p_tournament: january, p_play_date: wednesday, p_profiles: [p.high.id] })).rejects.toThrow()
  })

  it('envoie une seule fois, prévient le joueur, et chacun ne voit que son ticket', async () => {
    const sent = await rpc(adminU.client, 'send_tickets', { p_tournament: january, p_play_date: wednesday, p_profiles: [p.low1.id, p.low3.id, p.high.id] })
    expect(sent).toBe(3)
    await expect(rpc(adminU.client, 'send_tickets', { p_tournament: january, p_play_date: wednesday, p_profiles: [p.low2.id] })).rejects.toThrow(/déjà envoyés/)

    const mine = (await p.low1.client.from('tickets').select('kind, wins, played, choose_until, profile_id')).data!
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({ kind: 'inter_low', wins: 3, played: 3, profile_id: p.low1.id })
    expect(new Date(mine[0].choose_until).toISOString()).toBe(`${wednesday}T11:00:00.000Z`) // midi à Douala
    expect((await p.low2.client.from('tickets').select('id')).data).toHaveLength(0)

    const note = (await service.from('notifications').select('title, link').eq('profile_id', p.low1.id).eq('type', 'ticket')).data!
    expect(note).toEqual([{ title: 'Tu as gagné un ticket', link: '/ticket' }])
  })

  it('donne jusqu’à 10 h au ticket Frontière', async () => {
    await rpc(adminU.client, 'send_tickets', { p_tournament: january, p_play_date: saturday, p_profiles: [p.border.id, p.awake.id] })
    const rows = (await service.from('tickets').select('kind, choose_until').eq('play_date', saturday).order('kind')).data!
    expect(rows.map((r) => [r.kind, new Date(r.choose_until).toISOString()])).toEqual([
      ['awake', `${saturday}T11:00:00.000Z`],
      ['border', `${saturday}T09:00:00.000Z`],
    ])
  })
})
