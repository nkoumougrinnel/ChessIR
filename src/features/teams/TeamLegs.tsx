/**
 * Mes parties d'un soir d'équipes (maquettes SoirEquipe, EquipePartie1, EntreDeux, EquipePartie2) :
 * avant la 1re, en direct, entre deux, et la 3e quand l'échiquier est à 1 – 1.
 */
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { whatsappLink } from '../participation/phone'
import { TextLink } from '../participation/ui'
import { useLiveDetection } from '../tonight/BeforeGame'
import { Band, ChessComButton, COLOR_LABEL, OutlineLink, Sub } from '../tonight/parts'
import { useOpponentPhone } from '../tonight/useOpponentPhone'
import type { TonightMatch } from '../tonight/useTonight'
import type { Meeting } from './meetings'
import { boardLabel, pts, theTeam } from './night'
import { TeamMasks } from './parts'
import { teamName } from './rules'
import { hourLabel, hoursOf } from '../tonight/clock'

/** Mes points sur les parties validées de mon échiquier, et ceux de mon adversaire. */
export function myLegScore(legs: TonightMatch[]): { me: number; them: number } {
  let me = 0
  let them = 0
  for (const { match, color } of legs) {
    if (match.status !== 'validated' || !match.result) continue
    const p = match.result === 'draw' ? 0.5 : (match.result === 'white_win') === (color === 'white') ? 1 : 0
    me += p
    them += 1 - p
  }
  return { me, them }
}

/** Partie 1 · Partie 2 · (Partie 3) · Mon équipe : ce qui est fait en clair, la partie en cours en or. */
export function LegStrip({ count, current }: { count: number; current: number }) {
  // Avec une 3e partie, « Mon équipe » ne tient plus sur une ligne.
  const steps = [...Array.from({ length: count }, (_, i) => `Partie ${i + 1}`), count > 2 ? 'Équipe' : 'Mon équipe']
  return (
    <div className="-mx-4 grid gap-3 bg-night-800 px-5 pt-2 pb-2" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
      {steps.map((label, i) => (
        <div key={label}>
          <div className={cx('h-1.5 rounded-full', i < current ? 'bg-ink' : i === current ? 'bg-gold-400' : 'bg-night-500')} />
          <p className={cx('mt-2 text-[15px] font-semibold', i > current && 'text-night-400')}>{label}</p>
        </div>
      ))}
    </div>
  )
}

const ORDINAL = ['Première', 'Deuxième', 'Dernière'] as const
const LAUNCH = ['Défier maintenant', 'Lancer la deuxième partie', 'Lancer la dernière partie'] as const

/** Avant la 1re partie (maquette SoirEquipe). */
export function TeamEve({ tm, m, team, board, phase }: { tm: TonightMatch; m: Meeting; team: number; board: number; phase: 'day' | 'hour' | 'late' }) {
  const { nameOf } = useChampionship()
  const phone = useOpponentPhone(tm.match.id)
  const other = m.home === team ? m.away : m.home
  const hours = hoursOf(tm.round)
  const sub = { day: `${hourLabel(hours.start)}, deux parties de blitz chacun`, hour: 'C’est l’heure : deux parties de blitz chacun', late: `${hourLabel(hours.deadline)} passées : l’organisateur décide` }[phase]
  return (
    <>
      <Band>
        <div className="flex items-center justify-between gap-3">
          <TeamMasks team={team} size={72} />
          <span className="text-[18px] font-semibold text-muted">contre</span>
          <TeamMasks team={other} size={72} />
        </div>
        <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]">
          {teamName(team)} ou {teamName(other)} ?
        </h1>
        <Sub>{sub}</Sub>
      </Band>
      <p className="mt-6 text-[16px] text-muted">{boardLabel(board)} échiquier, tu commences avec {COLOR_LABEL[tm.color]}</p>
      <p className="truncate font-display text-[clamp(32px,11vw,44px)] leading-tight font-extrabold tracking-[-1.5px]">{nameOf(tm.opponentId)}</p>
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>{LAUNCH[0]}</ChessComButton>
      {phone && <OutlineLink href={whatsappLink(phone)}>Écrire sur WhatsApp</OutlineLink>}
      <div className="mt-6 flex justify-center"><TextLink to="/equipe">Voir mon équipe</TextLink></div>
    </>
  )
}

/** Entre deux parties, ou avant la 3e (maquette EntreDeux). */
export function BetweenLegs({ tm, legs, team }: { tm: TonightMatch; legs: TonightMatch[]; team: number }) {
  const { nameOf } = useChampionship()
  const phone = useOpponentPhone(tm.match.id)
  const index = (tm.match.leg ?? 2) - 1
  const s = myLegScore(legs)
  const line =
    index === 2
      ? '1 – 1 : la dernière partie décide.'
      : s.me > s.them
        ? `1 point de plus pour ${theTeam(team)}.`
        : s.me < s.them
          ? 'Tout se rejoue à la deuxième partie.'
          : 'Un demi-point de chaque côté.'
  return (
    <>
      <LegStrip count={legs.length} current={index} />
      <Band>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[clamp(88px,28vw,120px)] leading-[.85] font-extrabold">{pts(s.me)}</p>
            <p className="mt-4 text-[18px] font-semibold">Toi</p>
          </div>
          <p className="pt-8 font-display text-[40px] text-night-400">–</p>
          <div className="min-w-0 text-right">
            <p className="font-display text-[clamp(88px,28vw,120px)] leading-[.85] font-extrabold">{pts(s.them)}</p>
            <p className="mt-4 truncate text-[18px] font-semibold">{nameOf(tm.opponentId)}</p>
          </div>
        </div>
        <Sub>{line}</Sub>
      </Band>
      <h2 className="mt-6 font-display text-[clamp(30px,9vw,36px)] leading-[1.05] font-extrabold tracking-[-1px]">
        {ORDINAL[index]} partie,
        <br />
        avec {COLOR_LABEL[tm.color]}
      </h2>
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>{LAUNCH[index]}</ChessComButton>
      {phone && <OutlineLink href={whatsappLink(phone)}>Écrire sur WhatsApp</OutlineLink>}
      <div className="mt-6 flex justify-center"><TextLink to="/equipe">Voir mon équipe</TextLink></div>
    </>
  )
}

/** Partie en direct (maquettes EquipePartie1, EquipePartie2). */
export function TeamLive({ tm, legs }: { tm: TonightMatch; legs: TonightMatch[] }) {
  const { nameOf } = useChampionship()
  useLiveDetection(tm.match.id)
  const index = (tm.match.leg ?? 1) - 1
  const s = myLegScore(legs)
  const after =
    index === 0
      ? 'Il reste une partie après celle-ci.'
      : index === 2
        ? 'Celle-ci décide.'
        : s.me === s.them
          ? `${pts(s.me)} – ${pts(s.them)}.`
          : s.me > s.them
            ? `Tu mènes ${pts(s.me)} – ${pts(s.them)}.`
            : `Il mène ${pts(s.them)} – ${pts(s.me)}.`
  return (
    <>
      <LegStrip count={legs.length} current={index} />
      <Band>
        <h1 className="mt-4 font-display text-[clamp(48px,16vw,64px)] leading-[.95] font-extrabold tracking-[-3px]">
          Partie {index + 1}
          <br />
          en direct
        </h1>
        <Sub>
          Contre {nameOf(tm.opponentId)}, tu as {COLOR_LABEL[tm.color]}.
          <br />
          {after}
        </Sub>
      </Band>
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge={false}>Revenir sur Chess.com</ChessComButton>
      <p className="mt-3 text-[16px] text-muted">
        {index === 0 ? 'Dès qu’elle finit, la deuxième partie t’attend ici.' : 'Dès qu’elle finit, tu suis ton équipe ici.'}
      </p>
      <div className="mt-4 text-center">
        <Link to={`/matchs/${tm.match.id}/declarer`} className="inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">
          Déclarer un problème
        </Link>
      </div>
    </>
  )
}

/** J'ai déclaré, ou c'est contesté : la partie attend, la suivante peut se jouer. */
export function LegOnHold({ tm, legs, disputed }: { tm: TonightMatch; legs: TonightMatch[]; disputed: boolean }) {
  const { nameOf } = useChampionship()
  const index = (tm.match.leg ?? 1) - 1
  return (
    <>
      <LegStrip count={legs.length} current={index} />
      <Band>
        <h1 className="mt-4 font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2px]">
          {disputed ? 'L’organisateur décide' : 'En attente'}
        </h1>
        <Sub>
          {disputed
            ? `Ta partie ${index + 1} contre ${nameOf(tm.opponentId)} est contestée. Il tranche, et vous serez prévenus tous les deux.`
            : `Ta partie ${index + 1} compte dès que ${nameOf(tm.opponentId)} a confirmé.`}
        </Sub>
      </Band>
      <div className="mt-6 flex justify-center"><TextLink to="/equipe">Voir mon équipe</TextLink></div>
    </>
  )
}
