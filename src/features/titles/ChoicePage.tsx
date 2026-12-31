/** « Touche-les dans ton ordre » : l'élu classe les Ombres basses, l'Ombre basse classe les hautes (maquettes ChoixOmbre, ChoixHaute). */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { cx, EmptyState, ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { Swords } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { BigButton, Note } from '../participation/ui'
import { ShadowMask } from '../shadows/ShadowMask'
import { maskFor } from '../shadows/rules'
import { savePicks } from './api'
import { servedLine, togglePick, type TitleRound } from './rules'
import { useTitleNight } from './useTitleNight'
import { useTeamWeek } from '../teams/useTeamWeek'

const MASK = 46

export default function ChoicePage() {
  const { round: param } = useParams()
  const night = useTitleNight()
  const { tournament, participants, profiles, me } = useChampionship()
  const navigate = useNavigate()
  const { standings, seat } = useTeamWeek()
  const [order, setOrder] = useState<number[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (night.loading) return <PageLoader />
  const round = night.round
  if (!round || round !== (param as TitleRound) || night.phase !== 'choose' || !night.meChooser)
    return (
      <>
        <PageHeader title="" back />
        <EmptyState icon={Swords} title="Pas de choix à faire">Le choix se fait avant 15 h, le jour du duel.</EmptyState>
      </>
    )

  const teamOf = (profileId: string) => participants.find((p) => p.profile_id === profileId)?.team_id ?? null
  const myTeam = teamOf(me!.profile_id)
  const isTeammate = (profileId: string) => myTeam !== null && teamOf(profileId) === myTeam
  const rows = [...night.targets].sort((a, b) => Number(isTeammate(a.profile_id)) - Number(isTeammate(b.profile_id)) || a.place - b.place)
  const ratingOf = (profileId: string) => participants.find((p) => p.profile_id === profileId)?.rating
  // Tant que je n'ai rien touché, mon ordre enregistré.
  const myTeamNumber = seat(participants.find((p) => p.profile_id === me!.profile_id)?.id ?? '')?.team
  const teamRank = standings.find((r) => r.number === myTeamNumber)?.rank ?? null
  const picked = order ?? night.myPicks ?? []

  async function save() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      await savePicks(tournament.id, round!, picked)
      await night.reload()
      navigate('/', { replace: true })
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="" back />
      <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-[.98] font-extrabold tracking-[-2px]">Touche-les dans ton ordre</h1>
      <p className="mt-3 text-[17px] leading-snug text-muted">{servedLine(round, night.meChooser.serve, night.meChooser.place, teamRank)}</p>
      <ul className="mt-4 border-t border-line">
        {rows.map((t) => {
          const name = profiles.get(t.profile_id)?.display_name ?? '—'
          const mask = maskFor(t.place).name
          if (isTeammate(t.profile_id))
            return (
              <li key={t.place} className="flex min-h-[76px] items-center gap-4 border-b border-line py-3 text-muted">
                <ShadowMask place={t.place} size={MASK} className="opacity-45" />
                <span className="min-w-0">
                  <span className="block truncate text-[19px] font-semibold">{name}</span>
                  <span className="block text-[16px]">{round === 'elus' ? 'Ton coéquipier' : 'Ton ancien coéquipier'}, tu ne peux pas</span>
                </span>
              </li>
            )
          const rank = picked.indexOf(t.place)
          return (
            <li key={t.place} className="border-b border-line">
              <button type="button" onClick={() => setOrder(togglePick(picked, t.place))} aria-pressed={rank >= 0} className="flex min-h-[76px] w-full items-center gap-4 py-3 text-left">
                <ShadowMask place={t.place} size={MASK} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[19px] font-semibold">{name}</span>
                  <span className="block text-[16px] text-muted">{mask}, note {ratingOf(t.profile_id) ?? '—'}</span>
                </span>
                <span className={cx('grid size-11 shrink-0 place-items-center rounded-full font-display text-[20px] font-bold', rank >= 0 ? 'bg-ink text-night-950' : 'border-2 border-night-400')}>
                  {rank >= 0 ? rank + 1 : ''}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <ErrorBox>{error}</ErrorBox>
      <BigButton onClick={() => void save()} disabled={busy || picked.length === 0}>
        {busy ? <Spinner className="text-night-950" /> : 'Valider mon ordre'}
      </BigButton>
      <Note>{round === 'elus' ? 'Réponse à 15 h' : 'Avant mercredi 15 h'}</Note>
    </>
  )
}
