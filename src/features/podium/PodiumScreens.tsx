/** Le podium à l'écran Ce soir (maquettes Podium, PodiumMoi, FinMois). */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { Shield } from '../distinctions/Shield'
import { InfoRows, Note, TextLink } from '../participation/ui'
import { ShadowMask } from '../shadows/ShadowMask'
import { nextSeasonMonth, seasonMonth, seasonTitle } from '../standings/seasons'
import { ordinal } from '../standings/rules'
import { OutlineLink } from '../tonight/parts'
import { useAuth } from '../../state/auth'
import { fetchEarnedIds } from '../distinctions/api'
import { JANUARY } from '../distinctions/rules'
import { monthRatingDelta } from '../share/rules'
import { podiumGap, prizesLine, prizeStep } from './rules'
import type { Podium } from './usePodium'
import { useMomentOnce } from '../../components/Moment'

const RAYS = 'repeating-conic-gradient(from 0deg at 50% 36%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
const gold = 'btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]'
const points = (n: number) => `${n} point${n > 1 ? 's' : ''}`
/** Hauteur des marches : la 1re plus haute, la 3e plus basse. */
const STEP = { 1: 'h-[150px]', 2: 'h-[110px]', 3: 'h-[88px]' } as const
const STEP_ORDER = [2, 1, 3] as const
const MASK = { 1: 76, 2: 60, 3: 60 } as const
/** Les marches montent l'une après l'autre : la 3e, puis la 2e, puis la 1re. */
const STEP_DELAY_MS = { 3: 0, 2: 350, 1: 700 } as const

/** Les 3 premiers sur leurs marches, puis les 5 distinctions et leur gagnant. */
export function PodiumView({ p, action }: { p: Podium; action?: React.ReactNode }) {
  const { tournament } = useChampionship()
  const { play, skip } = useMomentOnce(`podium:${tournament?.id ?? ''}`)
  if (!tournament) return null
  return (
    <>
      <div onClick={play ? skip : undefined} className="-mx-4 bg-night-800 px-4 pt-1">
        <h1 className="font-display text-[clamp(36px,11vw,44px)] leading-none font-extrabold tracking-[-1.5px]">
          {seasonTitle(tournament)}
        </h1>
        <div className="mt-4 grid grid-cols-3 items-end gap-2">
          {STEP_ORDER.map((pos) => {
            const row = p.top[pos - 1]
            if (!row) return <span key={pos} />
            return (
              <div
                key={pos}
                className={cx('flex flex-col items-center text-center', play && 'animate-step-up')}
                style={play ? { animationDelay: `${STEP_DELAY_MS[pos]}ms` } : undefined}
              >
                <ShadowMask place={pos} size={MASK[pos]} />
                <span className="mt-2 mb-2 w-full truncate text-[16px] font-semibold">{row.display_name}</span>
                <div className={cx('flex w-full flex-col items-center justify-center rounded-t-[10px]', STEP[pos], pos === 1 ? 'bg-gold-400 text-night-950' : 'bg-night-600')}>
                  <span className="font-display text-[40px] leading-none font-extrabold">{pos}</span>
                  <span className="mt-1 text-[15px] font-semibold">{points(row.points)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <ul>
        {p.distinctions.map((d) => (
          <li key={d.code} className="flex min-h-[52px] items-center gap-3 border-b border-line py-1">
            {d.achievement && <Shield achievement={d.achievement} unlocked size={30} />}
            <span className="flex-1 text-[17px] text-muted">{d.achievement?.name}</span>
            <span className={cx('truncate text-[17px] font-semibold', !d.winner && 'text-faint')}>{d.winner ?? 'Personne'}</span>
          </li>
        ))}
      </ul>
      {action}
      <div className="mt-4 flex justify-center"><TextLink to="/partager/podium">Partager le podium</TextLink></div>
    </>
  )
}

/** Je suis sur le podium : ma place, mes points, mes prix. */
export function PodiumMe({ p }: { p: Podium }) {
  const step = prizeStep(p.prizes, p.hasAccount)
  return (
    <>
      <div className="-mx-4 -mt-16 flex flex-col items-center px-5 pt-20 pb-8 text-center" style={{ background: RAYS }}>
        <span className="grid size-[190px] place-items-center rounded-full bg-gold-400 font-display text-[92px] font-extrabold tracking-[-4px] text-night-950">
          {ordinal(p.myPos!)}
        </span>
        <h1 className="mt-8 font-display text-[clamp(44px,14vw,56px)] leading-[.98] font-extrabold tracking-[-2px]">Tu es sur le podium</h1>
      </div>
      <InfoRows rows={[['Tes points', String(p.myRow!.points)], ['Tes prix', prizesLine(p.prizes)]]} />
      <Link to="/prix" className={gold}>{step === 'form' ? 'Recevoir mes prix' : 'Mes prix'}</Link>
      <div className="mt-4 flex justify-center"><TextLink to="/podium">Voir le podium</TextLink></div>
    </>
  )
}

/** Je ne suis pas sur le podium : ma place, mes victoires, ma note, ma distinction. */
export function MonthEnd({ p }: { p: Podium }) {
  const { tournament, me, matches, achievements } = useChampionship()
  const { profile } = useAuth()
  const [earned, setEarned] = useState<Set<string>>(new Set())
  const uid = profile?.id
  useEffect(() => {
    if (uid) fetchEarnedIds(uid).then(setEarned, () => undefined)
  }, [uid])
  if (!tournament || !me || !p.myRow) return null
  const delta = monthRatingDelta(me, matches)
  const distinction = achievements.filter((a) => a.edition === JANUARY && a.kind === 'distinction' && earned.has(a.id)).at(-1)
  const gap = podiumGap(p.top[p.top.length - 1]?.points, p.myRow.points)
  const rows: Array<[string, string]> = [['Victoires', `${p.myRow.wins} sur ${p.myRow.played}`]]
  if (delta) rows.push(['Ta note', delta])
  if (distinction) rows.push(['Distinction', distinction.name])
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pt-2 pb-8">
        <p className="font-display text-[clamp(96px,30vw,128px)] leading-[.9] font-extrabold tracking-[-5px]">{ordinal(p.myPos!)}</p>
        <h1 className="mt-2 font-display text-[clamp(36px,11vw,44px)] leading-none font-extrabold tracking-[-1.5px]">de {seasonMonth(tournament)}</h1>
        {gap && <p className="mt-3 text-[17px] text-muted">{gap}.</p>}
      </div>
      <InfoRows rows={rows} />
      <Link to="/partager/mois" className={gold}>Partager mon mois</Link>
      <OutlineLink to="/podium">Voir le podium</OutlineLink>
      {p.prizes.length > 0 && <div className="mt-4 flex justify-center"><TextLink to="/prix">Recevoir ma part de la Prime</TextLink></div>}
      <Note>Les inscriptions de {nextSeasonMonth(tournament)} ouvrent bientôt.</Note>
    </>
  )
}
