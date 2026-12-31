/** Organisateur : donner une distinction pour une exception, ou en retirer une (maquette Récompenses). */
import { useState } from 'react'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { usePlayerAchievements } from '../../components/achievements'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { BigButton } from '../participation/ui'
import { JANUARY } from '../distinctions/rules'

/** Les dernières attributions montrées. */
const RECENT = 12
/** Ce que l'organisateur peut donner à la main : Fair-play et les distinctions du mois. */
const manual = (code: string, edition: string | null) => code === 'fair_play' || edition === JANUARY

export default function OrganizerAwardsPage() {
  const { loading, tournament, participants, achievements, nameOf, profiles, reload } = useChampionship()
  const [version, setVersion] = useState(0)
  const awards = usePlayerAchievements({ tournamentId: tournament?.id }, version)
  const [pid, setPid] = useState('')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (loading || awards === null) return <PageLoader />
  const players = participants.filter((p) => p.status === 'active').sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), 'fr'))
  const choices = achievements.filter((a) => manual(a.code, a.edition)).sort((a, b) => (a.code === 'fair_play' ? -1 : b.code === 'fair_play' ? 1 : a.sort_order - b.sort_order))
  const byId = new Map(achievements.map((a) => [a.id, a]))

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await reload()
      setVersion((v) => v + 1)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }
  const give = () => run(async () => {
    await admin.award(pid, code, null, note.trim())
    setNote('')
  })
  const revoke = (id: string) => (confirm === id ? run(async () => { await admin.revokeAward(id); setConfirm(null) }) : setConfirm(id))

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <h1 className="font-display text-[clamp(40px,13vw,52px)] leading-none font-extrabold tracking-[-2px]">Récompenses</h1>
      <p className="mt-3 text-[17px] leading-snug text-muted">L’app les donne toute seule. Ici, seulement pour une exception.</p>
      <label className="label mt-5" htmlFor="player">Joueur</label>
      <select id="player" className="input" value={pid} onChange={(e) => setPid(e.target.value)}>
        <option value="">Choisir…</option>
        {players.map((p) => <option key={p.id} value={p.id}>{nameOf(p.id)}</option>)}
      </select>
      <label className="label mt-4" htmlFor="award">Distinction</label>
      <select id="award" className="input" value={code} onChange={(e) => setCode(e.target.value)}>
        <option value="">Choisir…</option>
        {choices.map((a) => <option key={a.id} value={a.code}>{a.name}</option>)}
      </select>
      <label className="label mt-4" htmlFor="reason">Raison</label>
      <input id="reason" className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="A signalé son propre retard" />
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      <BigButton onClick={() => void give()} disabled={busy || !pid || !code}>{busy ? 'Un instant…' : 'Donner'}</BigButton>

      <h2 className="mt-9 border-b border-line pb-3 font-display text-[22px] font-bold">Dernières données</h2>
      {awards.length === 0 ? (
        <p className="mt-3 text-[16px] text-muted">Aucune distinction pour l’instant.</p>
      ) : (
        <ul className="divide-y divide-line border-b border-line">
          {awards.slice(0, RECENT).map((pa) => (
            <li key={pa.id} className="flex min-h-[60px] items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{nameOf(pa.participant_id)}</span>
                <span className="block truncate text-[15px] text-muted">
                  {byId.get(pa.achievement_id)?.name ?? 'Distinction'}, {pa.awarded_by ? `par ${profiles.get(pa.awarded_by)?.display_name ?? 'l’organisateur'}` : 'automatique'}
                </span>
              </span>
              <button onClick={() => void revoke(pa.id)} disabled={busy} className="min-h-11 shrink-0 text-[16px] font-semibold underline underline-offset-4">
                {confirm === pa.id ? 'Oui, retirer' : 'Retirer'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
