/** Un duel vu par ceux qui ne le jouent pas : miser, puis le résultat de sa mise (maquette FicheDuel). */
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Share } from 'lucide-react'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { placeLabel } from '../shadows/rules'
import { ShadowMask } from '../shadows/ShadowMask'
import { whenLabel } from '../tickets/rules'
import { eveningClock } from '../tonight/clock'
import { Band } from '../tonight/parts'
import { fetchDuelBetInfo } from './api'
import { BetForm } from './BetForm'
import { BetResult } from './BetResult'
import { betOutcome, type DuelBetInfo } from './rules'
import { useHoursOn } from '../tonight/useHours'

export default function DuelPage() {
  const { startOn } = useHoursOn()
  const { id } = useParams()
  const navigate = useNavigate()
  const { profiles } = useChampionship()
  const [info, setInfo] = useState<DuelBetInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const nameOf = (pid: string) => profiles.get(pid)?.display_name ?? 'Joueur'

  const load = useCallback(async () => {
    if (!id) return
    try {
      setInfo(await fetchDuelBetInfo(id))
      setError(null)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }, [id])
  useEffect(() => {
    void load()
  }, [load])

  if (error) return <><PageHeader title="" back="/" /><ErrorBox>{error}</ErrorBox></>
  if (!info) return <PageLoader />
  if (info.is_player) return <Navigate to={`/matchs/${info.match_id}`} replace />
  const outcome = betOutcome(info)
  if (outcome) return <BetResult info={info} outcome={outcome} nameOf={nameOf} onNext={() => navigate('/')} />

  const bet = info.bet
  const when = whenLabel(info.play_date, eveningClock(new Date()).date)
  const hour = startOn(info.play_date)
  return (
    <div className="pb-6">
      <Band>
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
          <Link to={`/partager/match/${info.match_id}`} aria-label="Partager l’affiche du duel" className="-mr-2 grid size-11 place-items-center"><Share size={22} /></Link>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Player name={nameOf(info.white.profile_id)} place={info.white.place} rating={info.white.rating} />
          <span className="self-start pt-8 text-[16px] text-muted">contre</span>
          <Player name={nameOf(info.black.profile_id)} place={info.black.place} rating={info.black.rating} right />
        </div>
        {info.black.place != null && (
          <p className="mt-5 font-display text-[21px] font-bold">Pour la {placeLabel(info.black.place)} place, {when} à {hour}</p>
        )}
      </Band>
      {bet && !editing ? (
        <>
          <p className="mt-6 font-display text-[24px] font-bold">Tu as misé {bet.stake} sur {nameOf(info[bet.pick].profile_id)}</p>
          <p className="mt-2 text-[16px] leading-snug text-muted">
            {info.open ? 'Tu peux changer d’avis tant que le duel n’a pas commencé.' : 'Les mises sont fermées : réponse après le duel.'}
          </p>
          {info.open && (
            <button onClick={() => setEditing(true)} className="mt-4 min-h-12 w-full rounded-[14px] border-2 border-night-400 text-[17px] font-semibold">
              Modifier ma mise
            </button>
          )}
        </>
      ) : !info.open ? (
        <p className="mt-6 text-[17px] leading-snug text-muted">Les mises sont fermées pour ce duel.</p>
      ) : info.balance + (bet?.stake ?? 0) < 1 ? (
        <p className="mt-6 text-[17px] leading-snug text-muted">
          Il te faut au moins 1 jeton pour miser. <Link to="/jetons" className="text-ink underline underline-offset-4">Comment en gagner</Link>
        </p>
      ) : (
        <BetForm info={info} nameOf={nameOf} onDone={() => { setEditing(false); void load() }} />
      )}
    </div>
  )
}

function Player({ name, place, rating, right = false }: { name: string; place: number | null; rating: number | null; right?: boolean }) {
  return (
    <div className={right ? 'flex min-w-0 flex-col items-end text-right' : 'flex min-w-0 flex-col items-start'}>
      {place != null ? <ShadowMask place={place} size={76} /> : <span className="h-[91px]" />}
      <span className="mt-3 max-w-full truncate font-display text-[22px] font-extrabold">{name}</span>
      <span className="text-[15px] text-muted">
        {place != null ? `${placeLabel(place)}, ` : 'Éveillé, '}note {rating ?? '—'}
      </span>
    </div>
  )
}
