/**
 * Me prévenir (01/01) : chacun règle ses notifications ; le rappel part une heure avant,
 * une seule fois, et seulement à ceux qui l'ont gardé ; le direct ne prévient que pour une Ombre.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
/** La date et la minute à Douala, comme le serveur. */
function doualaNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}
function sundayBefore(days: number) {
  const d = new Date(Date.now() - days * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() - DAY)
  return d.toISOString().slice(0, 10)
}

let adminU: TestUser, a: TestUser, b: TestUser
let t: string, week: string
const part = new Map<string, string>()
const reminders = async (u: TestUser) => (await service.from('notifications').select('title, body').eq('profile_id', u.id).eq('type', 'reminder')).data!

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Prévenir', { admin: true })
  ;[a, b] = await Promise.all(['Prévenir A', 'Prévenir B'].map((n) => createUser(n)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier prévenir', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active', rating: 1500 }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: sundayBefore(0) }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, a, b])
})

async function matchIn(offset: number) {
  const now = doualaNow()
  const start = now.minutes + offset
  const round = (await service.from('rounds').insert({ week_id: week, number: 1, play_date: now.date, start_minutes: start, deadline_minutes: start + 45 }).select('id').single()).data!.id
  const id = (await service.from('matches').insert({ tournament_id: t, round_id: round, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id
  return { id, round }
}
async function drop(m: { id: string; round: string }) {
  await service.from('matches').delete().eq('id', m.id)
  await service.from('rounds').delete().eq('id', m.round)
}

describe('me prévenir', () => {
  it('chacun change ses réglages, et seulement les siens', async () => {
    const { data } = await service.from('profiles').select('notify_challenge, notify_reminder, notify_live').eq('id', a.id).single()
    expect(data).toEqual({ notify_challenge: true, notify_reminder: true, notify_live: false })
    await a.client.from('profiles').update({ notify_live: true }).eq('id', a.id)
    await a.client.from('profiles').update({ notify_live: true }).eq('id', b.id)
    const { data: rows } = await service.from('profiles').select('id, notify_live').in('id', [a.id, b.id])
    expect(Object.fromEntries(rows!.map((r) => [r.id, r.notify_live]))).toEqual({ [a.id]: true, [b.id]: false })
  })

  it('le rappel part une heure avant, une fois, à ceux qui l’ont gardé', async () => {
    // Trop près de minuit à Douala : pas de soir possible dans l'heure, le test n'a pas de sens.
    if (doualaNow().minutes > 1380) return
    const later = await matchIn(90)
    expect(await rpc(adminU.client, 'send_match_reminders', {}).catch(() => 'refusé')).toBe('refusé')
    await service.rpc('send_match_reminders')
    expect(await reminders(a)).toHaveLength(0)
    await drop(later)

    await service.from('profiles').update({ notify_reminder: false }).eq('id', b.id)
    const soon = await matchIn(30)
    expect((await service.rpc('send_match_reminders')).data).toBe(1)
    expect((await service.rpc('send_match_reminders')).data).toBe(0)
    const got = await reminders(a)
    expect(got).toHaveLength(1)
    expect(got[0].title).toBe('Ton match dans une heure')
    expect(got[0].body).toMatch(/^Contre Prévenir B, à \d+ h/)
    expect(await reminders(b)).toHaveLength(0)
    await drop(soon)
  })
})
