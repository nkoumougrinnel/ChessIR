/**
 * Les duels de fin de saison (lot 5) : classement des équipes côté serveur (le même que l'app),
 * classement des cibles, attribution à 15 h (ordre de service, anciens coéquipiers, un adversaire
 * pour chacun, la mieux placée libre par défaut), puis l'échange des masques au résultat.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildMeetings } from '../../src/features/teams/meetings'
import { averageRating, teamStandings } from '../../src/features/teams/rules'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const PLAYERS = 18 // 12 Ombres + 6 Éveillés, un par équipe
const DAY = 86_400_000
let adminU: TestUser
let players: TestUser[]
let t: string
let tz: string
let weekId: string
const part: string[] = []
const users = () => [adminU, ...players]
const byId = (id: string) => players.findIndex((u) => u.id === id)

/** Un fuseau où il est 13 h maintenant : le choix des élus (midi – 15 h) est ouvert. */
function afternoonZone() {
  let offset = 13 - new Date().getUTCHours()
  if (offset < -11) offset += 24
  if (offset > 12) offset -= 24
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`
}

/** Le dernier soir des équipes, n jours avant aujourd'hui (les autres soirs le précèdent). */
async function lastNightDaysAgo(n: number) {
  const today = new Intl.DateTimeFormat('fr-CA', { timeZone: tz }).format(new Date())
  const last = Date.parse(`${today}T12:00:00Z`) - n * DAY
  // La semaine commence le dimanche d'avant le premier soir, comme en vrai.
  const first = new Date(last - 4 * DAY - 7 * DAY)
  first.setUTCDate(first.getUTCDate() - first.getUTCDay())
  await service.from('weeks').update({ start_date: first.toISOString().slice(0, 10) }).eq('id', weekId)
  const { data: rounds } = await service.from('rounds').select('id, number').eq('week_id', weekId).lte('number', 5)
  for (const r of rounds!) {
    const { error } = await service.from('rounds').update({ play_date: new Date(last - (5 - r.number) * DAY).toISOString().slice(0, 10) }).eq('id', r.id)
    if (error) throw new Error(error.message)
  }
}

async function shadowAt(place: number) {
  const { data } = await service.from('shadows').select('profile_id').eq('tournament_id', t).eq('place', place).maybeSingle()
  return data ? byId(data.profile_id) : null
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Titres', { admin: true })
  players = await Promise.all(Array.from({ length: PLAYERS }, (_, i) => createUser(`Joueur Titres ${i + 1}`)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier titres', p_bye_points: 3 })) as string
  const { data } = await service
    .from('participants')
    .insert(players.map((u, i) => ({ tournament_id: t, profile_id: u.id, status: 'active', initial_elo: 1500 - i * 20, rating: 1500 - i * 20 })))
    .select('id, profile_id')
  for (const u of players) part.push(data!.find((r) => r.profile_id === u.id)!.id)
  await service.from('shadows').insert(players.slice(0, 12).map((u, i) => ({ tournament_id: t, place: i + 1, profile_id: u.id })))
  tz = afternoonZone()
  await service.from('tournaments').update({ timezone: tz }).eq('id', t)
  await rpc(adminU.client, 'start_tournament', { p_tournament: t })
  // Équipe n : l'Ombre n, l'Ombre n + 6 et un Éveillé.
  const teams = Array.from({ length: 6 }, (_, i) => ({ number: i + 1, members: [i, i + 6, i + 12].map((k) => part[k]) }))
  await rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: '2027-01-17', p_teams: teams })
  weekId = (await service.from('weeks').select('id').eq('tournament_id', t).single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('le classement des équipes', () => {
  it('le serveur classe les équipes comme l’app', async () => {
    const results = ['white_win', 'black_win', 'draw'] as const
    const { data: rounds } = await service.from('rounds').select('id, number, play_date').eq('week_id', weekId)
    const firstTwo = rounds!.filter((r) => r.number <= 3).map((r) => r.id)
    const { data: legs } = await service.from('matches').select('id, leg').in('round_id', firstTwo).order('id')
    for (const [i, m] of legs!.entries()) {
      await service.from('matches').update({ status: 'validated', result: results[(i * 7) % 3], validated_at: new Date().toISOString() }).eq('id', m.id)
    }
    const { data: deciders } = await service.from('matches').select('id').in('round_id', firstTwo).eq('leg', 3)
    for (const [i, m] of deciders!.entries()) {
      if (i % 2 === 0) await service.from('matches').update({ status: 'validated', result: results[i % 3], validated_at: new Date().toISOString() }).eq('id', m.id)
    }

    const server = (await rpc(players[0].client, 'team_week_order', { p_tournament: t })) as Array<{ team_number: number; rank: number }>
    const { data: matches } = await service.from('matches').select('id, round_id, white_id, black_id, status, result, leg, tie_key').eq('stage', 'team').eq('tournament_id', t)
    const { data: byes } = await service.from('byes').select('round_id, participant_id').in('round_id', rounds!.map((r) => r.id))
    const { data: parts } = await service.from('participants').select('id, rating, team_id, team_rank').eq('tournament_id', t)
    const { data: teamRows } = await service.from('teams').select('id, number').eq('tournament_id', t)
    const numberOf = new Map(teamRows!.map((x) => [x.id, x.number]))
    const seat = (id: string) => {
      const p = parts!.find((x) => x.id === id)
      return p?.team_id ? { team: numberOf.get(p.team_id)!, board: p.team_rank! } : null
    }
    const meetings = buildMeetings(rounds!, matches!, byes!, seat)
    const members = (n: number) => parts!.filter((p) => p.team_id && numberOf.get(p.team_id) === n).map((p) => p.id)
    const client = teamStandings(meetings, (n) => averageRating(members(n), (id) => parts!.find((p) => p.id === id)?.rating ?? 0))
    expect(server.sort((a, b) => a.rank - b.rank).map((r) => r.team_number)).toEqual(client.map((r) => r.number))
  })
})

describe('les duels des élus, dimanche', () => {
  let order: number[]

  beforeAll(async () => {
    order = ((await rpc(players[0].client, 'team_week_order', { p_tournament: t })) as Array<{ team_number: number; rank: number }>)
      .sort((a, b) => a.rank - b.rank)
      .map((r) => r.team_number)
    // L'élu de l'équipe n est son Éveillé (joueur n + 11).
    await service.from('elected').insert(order.map((n) => ({ tournament_id: t, team_number: n, profile_id: players[n + 11].id, votes: 0, voters: 2, by_default: false })))
    await lastNightDaysAgo(1)
  })

  const elu = (rank: number) => players[order[rank - 1] + 11]
  /** La place de l'Ombre basse d'une équipe : son ancien coéquipier. */
  const lowOf = (rank: number) => order[rank - 1] + 6

  it('refuse un ancien coéquipier, et qui ne choisit pas', async () => {
    await expect(rpc(elu(1).client, 'save_title_picks', { p_tournament: t, p_round: 'elus', p_places: [lowOf(1)] })).rejects.toThrow(/coéquipier/)
    await expect(rpc(players[0].client, 'save_title_picks', { p_tournament: t, p_round: 'elus', p_places: [7] })).rejects.toThrow(/ne choisis pas/)
    await expect(rpc(elu(1).client, 'save_title_picks', { p_tournament: t, p_round: 'elus', p_places: [3] })).rejects.toThrow(/ne peut pas/)
  })

  it('à 15 h : chacun sa première cible possible, sans priver un suivant, la mieux placée par défaut', async () => {
    // Le rang i prend la basse de l'équipe suivante (le 3e essaie d'abord une place déjà prise) :
    // restent la basse du 1er et celle du 6e. Par défaut, le 5e prendrait la mieux placée ;
    // il doit laisser au 6e la seule qu'il peut défier.
    const picks = [[lowOf(2)], [lowOf(3)], [lowOf(2), lowOf(4)], [lowOf(5)]]
    for (const [i, p] of picks.entries()) await rpc(elu(i + 1).client, 'save_title_picks', { p_tournament: t, p_round: 'elus', p_places: p })
    const { data: seen } = await elu(1).client.from('title_picks').select('chooser_id')
    expect(seen!.every((r) => r.chooser_id === elu(1).id)).toBe(true)

    await lastNightDaysAgo(2)
    await rpc(players[0].client, 'settle_title_duels', { p_tournament: t, p_round: 'elus' })
    await rpc(players[1].client, 'settle_title_duels', { p_tournament: t, p_round: 'elus' })
    const { data: tickets } = await service.from('tickets').select('profile_id, target_place, attacker_place, kind, match_id').eq('tournament_id', t).eq('kind', 'elected')
    expect(tickets).toHaveLength(6)
    const placeOf = (rank: number) => tickets!.find((k) => k.profile_id === elu(rank).id)?.target_place
    // Personne contre son ancien coéquipier, toutes les basses prises.
    for (let r = 1; r <= 6; r++) expect(placeOf(r)).not.toBe(lowOf(r))
    expect(tickets!.map((k) => k.target_place).sort((x, y) => x! - y!)).toEqual([7, 8, 9, 10, 11, 12])
    expect(tickets!.every((k) => k.attacker_place === null && k.match_id)).toBe(true)
    expect([1, 2, 3, 4].map(placeOf)).toEqual([lowOf(2), lowOf(3), lowOf(4), lowOf(5)])
    expect(placeOf(5)).toBe(lowOf(6))
    expect(placeOf(6)).toBe(lowOf(1))
    const { data: m } = await service.from('matches').select('white_id, stage').eq('id', tickets!.find((k) => k.profile_id === elu(1).id)!.match_id!).single()
    expect(m).toMatchObject({ white_id: part[order[0] + 11], stage: 'duel' })
  })

  it('un élu qui gagne prend le masque ; une nulle le laisse', async () => {
    const { data: tickets } = await service.from('tickets').select('profile_id, target_place, match_id').eq('tournament_id', t).eq('kind', 'elected')
    const win = tickets!.find((k) => k.profile_id === elu(1).id)!
    const draw = tickets!.find((k) => k.profile_id === elu(2).id)!
    const loser = await shadowAt(win.target_place!)
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: new Date().toISOString() }).eq('id', win.match_id!)
    await service.from('matches').update({ status: 'validated', result: 'draw', validated_at: new Date().toISOString() }).eq('id', draw.match_id!)
    expect(await shadowAt(win.target_place!)).toBe(byId(elu(1).id))
    const { data: gone } = await service.from('shadows').select('place').eq('tournament_id', t).eq('profile_id', players[loser!].id)
    expect(gone).toHaveLength(0)
    expect(await shadowAt(draw.target_place!)).not.toBe(byId(elu(2).id))
  })
})

describe('les duels des titres, mercredi', () => {
  it('les basses classent les hautes ; une victoire échange les masques', async () => {
    await lastNightDaysAgo(4)
    const holder = async (place: number) => players[(await shadowAt(place))!]
    const seventh = await holder(7)
    await expect(rpc(players[0].client, 'save_title_picks', { p_tournament: t, p_round: 'titres', p_places: [2] })).rejects.toThrow(/ne choisis pas/)
    await rpc(seventh.client, 'save_title_picks', { p_tournament: t, p_round: 'titres', p_places: [6, 5] })
    // Mercredi passé (deux jours plus tôt que le dimanche simulé avant : pas le même soir).
    await lastNightDaysAgo(6)
    await rpc(players[0].client, 'settle_title_duels', { p_tournament: t, p_round: 'titres' })
    const { data: tickets } = await service.from('tickets').select('profile_id, target_place, attacker_place, match_id').eq('tournament_id', t).eq('kind', 'title')
    expect(tickets).toHaveLength(6)
    expect(tickets!.map((k) => k.target_place).sort((x, y) => x! - y!)).toEqual([1, 2, 3, 4, 5, 6])
    const mine = tickets!.find((k) => k.profile_id === seventh.id)!
    expect(mine.attacker_place).toBe(7)
    const target = mine.target_place!
    const high = await holder(target)
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: new Date().toISOString() }).eq('id', mine.match_id!)
    expect((await holder(target)).id).toBe(seventh.id)
    expect((await holder(7)).id).toBe(high.id)
  })
})
