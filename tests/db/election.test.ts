/**
 * Le vote de l'élu (lot 5) : candidats, bulletin secret et modifiable, fenêtre du vote,
 * dépouillement (voix, puis le mieux classé ; un seul Éveillé élu d'office ; sans Éveillé, pas d'élu).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const PLAYERS = 20 // 12 Ombres + 8 Éveillés
let adminU: TestUser
let players: TestUser[]
let t: string
let tz: string
const part: string[] = []
const users = () => [adminU, ...players]
/** Éveillés par équipe (indices dans players). Le seul Éveillé de l'équipe 6 sera suspendu : elle n'en a plus. */
const AWAKE: number[][] = [[12, 15], [13, 16], [14], [17], [18], [19]]

/** Un fuseau où il est 6 h du matin maintenant : le vote (samedi 23 h – dimanche midi) est alors ouvert. */
function morningZone() {
  let offset = 6 - new Date().getUTCHours()
  if (offset < -11) offset += 24
  if (offset > 12) offset -= 24
  // Les fuseaux Etc/GMT ont le signe inversé : Etc/GMT-3 est UTC+3.
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`
}

/** Déplace le dernier soir des équipes à hier (vote ouvert), ou quelques jours plus tôt (vote fini). */
async function shiftWeek(extraDays: number) {
  const today = new Intl.DateTimeFormat('fr-CA', { timeZone: tz }).format(new Date())
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1 - extraDays)
  const week = (await service.from('weeks').select('id').eq('tournament_id', t).eq('kind', 'teams').single()).data!
  const { data: rounds } = await service.from('rounds').select('id, number').eq('week_id', week.id)
  for (const r of rounds!) {
    const day = new Date(d)
    day.setUTCDate(day.getUTCDate() - (5 - r.number))
    const { error } = await service.from('rounds').update({ play_date: day.toISOString().slice(0, 10) }).eq('id', r.id)
    if (error) throw new Error(error.message)
  }
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Vote', { admin: true })
  players = await Promise.all(Array.from({ length: PLAYERS }, (_, i) => createUser(`Joueur Vote ${i + 1}`)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier vote', p_bye_points: 3 })) as string
  const { data } = await service
    .from('participants')
    .insert(players.map((u, i) => ({ tournament_id: t, profile_id: u.id, status: 'active', initial_elo: 1500 - i * 20, rating: 1500 - i * 20 })))
    .select('id, profile_id')
  for (const u of players) part.push(data!.find((r) => r.profile_id === u.id)!.id)
  await service.from('shadows').insert(players.slice(0, 12).map((u, i) => ({ tournament_id: t, place: i + 1, profile_id: u.id })))
  tz = morningZone()
  const { error: tzError } = await service.from('tournaments').update({ timezone: tz }).eq('id', t)
  if (tzError) throw new Error(tzError.message)
  await rpc(adminU.client, 'start_tournament', { p_tournament: t })
  const teams = AWAKE.map((awake, i) => ({ number: i + 1, members: [i, i + 6, ...awake].map((k) => part[k]) }))
  await rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: '2027-01-17', p_teams: teams })
  await service.from('participants').update({ status: 'suspended' }).eq('id', part[19])
  // Sans les points des échiquiers vides, le classement suit la note : l'ordre des candidats est connu.
  await service.from('byes').delete().in('participant_id', part)
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('le vote de l’élu', () => {
  it('refuse de voter avant l’ouverture', async () => {
    await expect(rpc(players[0].client, 'cast_vote', { p_tournament: t, p_candidate: players[12].id })).rejects.toThrow(/pas encore ouvert/)
  })

  it('les deux Éveillés les mieux classés sont candidats ; les candidats ne votent pas', async () => {
    await shiftWeek(0)
    const cands = (await rpc(players[0].client, 'election_candidates', { p_tournament: t })) as Array<{ team_number: number; profile_id: string; seat: number }>
    expect(cands.filter((c) => c.team_number === 1).sort((a, b) => a.seat - b.seat).map((c) => c.profile_id)).toEqual([players[12].id, players[15].id])
    expect(cands.filter((c) => c.team_number === 6)).toHaveLength(0)
    await expect(rpc(players[12].client, 'cast_vote', { p_tournament: t, p_candidate: players[15].id })).rejects.toThrow(/candidats ne votent pas/)
    await expect(rpc(players[0].client, 'cast_vote', { p_tournament: t, p_candidate: players[13].id })).rejects.toThrow(/pas candidat dans ton équipe/)
  })

  it('le bulletin se change, reste secret, et compte dans la participation', async () => {
    await rpc(players[0].client, 'cast_vote', { p_tournament: t, p_candidate: players[12].id })
    await rpc(players[0].client, 'cast_vote', { p_tournament: t, p_candidate: players[15].id })
    await rpc(players[6].client, 'cast_vote', { p_tournament: t, p_candidate: players[15].id })
    // Équipe 2 : une voix chacun.
    await rpc(players[1].client, 'cast_vote', { p_tournament: t, p_candidate: players[16].id })
    await rpc(players[7].client, 'cast_vote', { p_tournament: t, p_candidate: players[13].id })
    const { data: seen } = await players[0].client.from('election_votes').select('voter_id, candidate_id')
    expect(seen).toEqual([{ voter_id: players[0].id, candidate_id: players[15].id }])
    const turnout = (await rpc(players[0].client, 'election_turnout', { p_tournament: t })) as Array<{ team_number: number; cast_votes: number; voters: number }>
    expect(turnout.find((r) => r.team_number === 1)).toMatchObject({ cast_votes: 2, voters: 2 })
    expect(turnout.find((r) => r.team_number === 4)).toMatchObject({ cast_votes: 0, voters: 2 })
    await rpc(players[0].client, 'settle_election', { p_tournament: t })
    expect((await service.from('elected').select('team_number').eq('tournament_id', t)).data).toHaveLength(0)
  })

  it('l’organisateur voit qui passe là où tout le monde a voté ; personne ne voit le décompte', async () => {
    await expect(rpc(players[0].client, 'election_leaders', { p_tournament: t })).rejects.toThrow()
    await expect(rpc(players[0].client, 'election_tally', { p_tournament: t })).rejects.toThrow()
    const leaders = (await rpc(adminU.client, 'election_leaders', { p_tournament: t })) as Array<{ team_number: number; profile_id: string }>
    // Équipe 1 : 2 votes sur 2 ; équipe 2 : 2 sur 2, égalité, le mieux classé.
    expect(leaders.sort((a, b) => a.team_number - b.team_number)).toEqual([
      { team_number: 1, profile_id: players[15].id },
      { team_number: 2, profile_id: players[13].id },
    ])
  })

  it('relance les votants qui n’ont pas voté (organisateur seulement)', async () => {
    await expect(rpc(players[0].client, 'nudge_voters', { p_tournament: t })).rejects.toThrow()
    // 6 équipes × 2 Ombres, plus les Éveillés non candidats (aucun ici), moins les 4 qui ont voté.
    expect(await rpc(adminU.client, 'nudge_voters', { p_tournament: t })).toBe(8)
  })

  it('à midi : le plus de voix, puis le mieux classé ; un seul Éveillé élu d’office ; sans Éveillé, pas d’élu', async () => {
    await shiftWeek(2)
    await expect(rpc(players[0].client, 'cast_vote', { p_tournament: t, p_candidate: players[12].id })).rejects.toThrow(/terminé/)
    await rpc(players[3].client, 'settle_election', { p_tournament: t })
    await rpc(players[4].client, 'settle_election', { p_tournament: t })
    const { data } = await service.from('elected').select('team_number, profile_id, votes, by_default').eq('tournament_id', t).order('team_number')
    expect(data!.map((e) => [e.team_number, e.profile_id, e.votes, e.by_default])).toEqual([
      [1, players[15].id, 2, false],
      [2, players[13].id, 1, false],
      [3, players[14].id, 0, true],
      [4, players[17].id, 0, true],
      [5, players[18].id, 0, true],
    ])
    const { data: told } = await service.from('notifications').select('title').eq('profile_id', players[15].id).like('title', "%t'a choisi")
    expect(told).toHaveLength(1)
  })
})
