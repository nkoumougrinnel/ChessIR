/**
 * Les duels du soir puis leur bilan (maquettes SoirElus, SoirTitres, BilanTitres),
 * à Ce soir pour ceux qui ne jouent pas, et sur /duels-fin/:round.
 */
import { Link, useParams } from 'react-router-dom'
import { Swords } from 'lucide-react'
import { EmptyState, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { ShadowMask } from '../shadows/ShadowMask'
import { Band } from '../tonight/parts'
import { handsLine, settled, type TitleRound } from './rules'
import type { TitleNight } from './useTitleNight'
import { useTitleNight } from './useTitleNight'
import { useHoursOn } from '../tonight/useHours'

const MASK = 44

export function NightList({ night, nextMatch }: { night: TitleNight; nextMatch?: string | null }) {
  const { startOn } = useHoursOn()
  const { profiles } = useChampionship()
  const round = night.round as TitleRound
  const name = (id: string) => profiles.get(id)?.display_name ?? '—'
  const rows = night.duels.map((d) => ({ d, m: night.matchOf(d) }))
  const done = rows.length > 0 && rows.every((r) => settled(r.m))
  const changes = rows.filter((r) => settled(r.m) && r.m!.result === 'white_win').length
  const title = done ? handsLine(changes) : round === 'elus' ? `${rows.length} élus,\n${rows.length} masques` : 'Qui monte ce soir ?'
  return (
    <>
      <Band>
        <h1 className="mt-2 whitespace-pre-line font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]">{title}</h1>
      </Band>
      <ul className="mt-2">
        {rows.map(({ d, m }) => {
          const over = settled(m)
          const attackerWon = over && m!.result === 'white_win'
          const [first, second] = attackerWon || !over ? [d.attacker, d.target] : [d.target, d.attacker]
          const verb = !over ? 'défie' : attackerWon ? 'bat' : 'repousse'
          return (
            <li key={d.target_place} className="flex min-h-[80px] items-center gap-4 border-b border-line py-3">
              <span className="flex shrink-0 items-center gap-1">
                {round === 'titres' && !over && d.attacker_place && <ShadowMask place={d.attacker_place} size={MASK} />}
                <ShadowMask place={d.target_place} size={MASK} />
              </span>
              <span className="min-w-0 flex-1 text-[17px] leading-snug">
                <span className="block truncate font-semibold">{name(first)}{!over && <span className="font-normal"> {verb}</span>}</span>
                <span className={over ? 'block truncate text-[15px] text-muted' : 'block truncate font-semibold'}>{over ? `${verb} ${name(second)}` : name(second)}</span>
              </span>
              {!over && m ? (
                <Link to={`/duels/${m.id}`} className="shrink-0 py-3 text-[16px] font-semibold underline underline-offset-4">Miser</Link>
              ) : (
                <span className={attackerWon ? 'shrink-0 text-[16px] font-semibold text-gold-400' : 'shrink-0 text-[16px] text-muted'}>
                  {attackerWon ? (round === 'elus' ? 'Nouvelle Ombre' : 'Monte') : 'Garde'}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {round === 'elus' && !done && <p className="mt-4 text-[16px] leading-snug text-muted">Tous à {startOn(night.window?.play_date)}. Pas de match au classement général ce soir.</p>}
      {nextMatch && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-[16px] bg-night-800 px-5 py-5">
          <span className="text-[16px] text-muted">{round === 'titres' && !done ? 'Ton dernier match' : 'Ton prochain match'}</span>
          <span className="font-display text-[20px] font-bold">{nextMatch}</span>
        </div>
      )}
    </>
  )
}

/** /duels-fin/:round : la liste, depuis « Voir les 6 duels ». */
export default function NightListPage() {
  const { round } = useParams()
  const night = useTitleNight()
  if (night.loading) return <PageLoader />
  return (
    <>
      <PageHeader title="" back />
      {night.round === round && night.duels.length > 0 ? (
        <NightList night={night} />
      ) : (
        <EmptyState icon={Swords} title="Pas encore de duels">Les duels sont fixés à 15 h, le jour même.</EmptyState>
      )}
    </>
  )
}
