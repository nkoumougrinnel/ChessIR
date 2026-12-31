/** Organisateur : former les 6 équipes, échanger des Éveillés, puis publier la semaine (maquette FormerEquipes). */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageHeader, PageLoader, Spinner, cx } from '../../components/ui'
import { SEASON } from '../participation/season'
import { KING_PLACE, SHADOW_COUNT } from '../shadows/rules'
import { ShadowMask } from '../shadows/ShadowMask'
import { useShadows } from '../shadows/useShadows'
import { publishTeamWeek } from '../teams/api'
import { averageRating, formTeams, swapMembers, teamName, type FormedTeam, type TeamCandidate } from '../teams/rules'
import { useTeamWeek } from '../teams/useTeamWeek'
import { CloseWeek } from './CloseWeek'
import { OrgaTitle } from './parts'
import { TeamSwap } from './TeamSwap'

export default function TeamsFormPage() {
  const { loading, tournament, participants, nameOf, weeks, reload } = useChampionship()
  const { rows, loading: shadowsLoading } = useShadows()
  const published = useTeamWeek()
  const navigate = useNavigate()
  const [swaps, setSwaps] = useState<Array<[string, string]>>([])
  const [picking, setPicking] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ratingOf = useMemo(() => {
    const m = new Map(participants.map((p) => [p.id, p.rating ?? p.initial_elo ?? 0]))
    return (id: string) => m.get(id) ?? 0
  }, [participants])
  const shadowPlace = useMemo(() => {
    const byProfile = new Map(rows.map((r) => [r.profile_id, r.place]))
    return (id: string) => byProfile.get(participants.find((p) => p.id === id)?.profile_id ?? '')
  }, [rows, participants])
  const isAwake = (id: string) => shadowPlace(id) === undefined

  const teams = useMemo<FormedTeam[]>(() => {
    const players = participants.filter((p) => p.status === 'active' && shadowPlace(p.id) !== KING_PLACE)
    const candidate = (id: string): TeamCandidate => ({ participantId: id, rating: ratingOf(id), name: nameOf(id) })
    const byPlace = new Map(players.filter((p) => !isAwake(p.id)).map((p) => [shadowPlace(p.id)!, candidate(p.id)]))
    const base = formTeams((place) => (place <= SHADOW_COUNT ? byPlace.get(place) ?? null : null), players.filter((p) => isAwake(p.id)).map((p) => candidate(p.id)))
    return swaps.reduce((acc, [a, b]) => swapMembers(acc, a, b, ratingOf, nameOf), base)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants, rows, swaps, ratingOf])

  if (loading || shadowsLoading || published.loading) return <PageLoader />
  const back = <PageHeader title="" back="/organiser" />
  if (!tournament || tournament.status !== 'active') return <>{back}<ErrorBox>La saison n’est pas en cours.</ErrorBox></>
  if (published.week) return <>{back}<OrgaTitle>Les 6 équipes</OrgaTitle><p className="mt-3 text-[17px] text-muted">Elles sont publiées : chaque joueur connaît son équipe.</p></>
  if (picking)
    return (
      <TeamSwap
        who={picking}
        teams={teams}
        isAwake={isAwake}
        ratingOf={ratingOf}
        onBack={() => setPicking(null)}
        onPick={(other) => {
          setSwaps((s) => [...s, [picking, other]])
          setPicking(null)
        }}
      />
    )

  const activeWeek = weeks.find((w) => w.status === 'active')
  const biggest = Math.max(...teams.map((t) => t.members.length))

  async function publish() {
    if (!confirming) return setConfirming(true)
    setBusy(true)
    setError(null)
    try {
      await publishTeamWeek(tournament!.id, SEASON.teamWeekStart, teams)
      await reload()
      navigate('/organiser')
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="pb-6">
      {back}
      <OrgaTitle>Les 6 équipes</OrgaTitle>
      <p className="mt-3 text-[17px] leading-snug text-muted">Les meilleurs Éveillés vont aux équipes les plus faibles. Touche-les pour les échanger.</p>
      <ul className="mt-5 space-y-3">
        {teams.map((t) => (
          <li key={t.number} className="rounded-[16px] bg-night-800 px-4 py-4">
            <div className="flex items-center gap-3">
              <ShadowMask place={t.number} size={30} />
              <h2 className="flex-1 text-[20px] font-semibold">{teamName(t.number)}</h2>
              <span className={cx('text-[15px]', t.members.length < biggest ? 'font-semibold text-gold-400' : 'text-muted')}>
                {t.members.length < biggest ? `Il manque ${biggest - t.members.length} joueur${biggest - t.members.length > 1 ? 's' : ''}` : `Moyenne ${averageRating(t.members, ratingOf)}`}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4">
              {t.members.map((id) =>
                isAwake(id) ? (
                  <button key={id} type="button" onClick={() => setPicking(id)} className="min-h-11 text-[17px] underline underline-offset-4">{nameOf(id)}</button>
                ) : (
                  <span key={id} className="flex min-h-11 items-center text-[17px]">{nameOf(id)}</span>
                ),
              )}
            </div>
          </li>
        ))}
      </ul>
      {activeWeek ? (
        <CloseWeek week={activeWeek} />
      ) : (
        <>
          <ErrorBox>{error}</ErrorBox>
          <button type="button" onClick={() => void publish()} disabled={busy} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
            {busy ? <Spinner className="text-night-950" /> : confirming ? 'Oui, publier les équipes' : 'Publier les équipes'}
          </button>
          {confirming && !busy && <p className="mt-3 text-center text-[15px] text-muted">Les équipes ne changeront plus, et les 5 soirs sont créés.</p>}
        </>
      )}
    </div>
  )
}
