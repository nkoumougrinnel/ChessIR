/** Briques des écrans d'équipes : les deux masques d'une équipe, et la carte d'une rencontre (maquette RencontreDirect). */
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { ShadowMask } from '../shadows/ShadowMask'
import type { Meeting } from './meetings'
import { boardWinner, legCount, liveScore, playedPoints, pts } from './night'
import { LOW_OFFSET, TIE_DRAW_POINTS, TIE_WIN_POINTS, teamName } from './rules'
import { useHoursOn } from '../tonight/useHours'

/** Le masque de l'Ombre haute de l'équipe, et celui de son Ombre basse, plus petit, en bas à droite. */
export function TeamMasks({ team, size }: { team: number; size: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-end" style={{ width: size * 1.45 }}>
      <ShadowMask place={team} size={size} />
      <ShadowMask place={team + LOW_OFFSET} size={size * 0.55} className="-ml-[18%]" />
    </span>
  )
}

/** « Finie », « En direct » ou l'heure du soir. */
function statusOf(m: Meeting, hour: string): { label: string; live: boolean } {
  if (m.score.finished) return { label: 'Finie', live: false }
  const started = m.boards.some((b) => b.home && b.away && b.legs.some((l) => l?.result))
  return started ? { label: 'En direct', live: true } : { label: hour, live: false }
}

/** La ligne sous le score d'un échiquier : « Fini », « +3 points », « +1 chacun »… */
function boardSub(b: Meeting['boards'][number], myId: string | undefined, nameOf: (id: string) => string, hour: string): string {
  const winner = boardWinner(b)
  if (!winner) return b.legs.some((l) => l?.result) ? 'En cours' : hour
  if (winner === 'tie') return `+${TIE_DRAW_POINTS} chacun`
  const who = winner === 'home' ? b.home! : b.away!
  return who === myId ? `+${TIE_WIN_POINTS} points` : `+${TIE_WIN_POINTS} pour ${nameOf(who)}`
}

/** Le haut d'une rencontre : masques, score, état ; puis un échiquier par ligne, le mien en clair. */
export function MeetingCard({ m, linkBoards = false }: { m: Meeting; linkBoards?: boolean }) {
  const { me, nameOf } = useChampionship()
  const score = m.score.finished ? m.score : liveScore(m)
  const { startOn } = useHoursOn()
  const status = statusOf(m, startOn(m.date))
  const side = (team: number, align: 'left' | 'right') => (
    <div className={cx('flex min-w-0 flex-col gap-3', align === 'right' ? 'items-end' : 'items-start')}>
      <TeamMasks team={team} size={52} />
      <span className="truncate font-display text-[20px] font-bold">{teamName(team)}</span>
    </div>
  )
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pt-2 pb-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {side(m.home, 'left')}
          <div className="text-center">
            <p className="font-display text-[clamp(44px,14vw,64px)] leading-none font-extrabold tracking-[-2px] whitespace-nowrap">
              {pts(score.home)} – {pts(score.away)}
            </p>
            <p className={cx('mt-4 text-[17px] font-semibold', status.live ? 'text-gold-400' : 'text-muted')}>{status.label}</p>
          </div>
          {side(m.away, 'right')}
        </div>
        <p className="mt-6 text-center text-[15px] text-muted">{legCount(m)} parties, 1 point par victoire, un demi par nulle</p>
      </div>
      <ul className="-mx-4 mt-3">
        {m.boards.map((b) => {
          const mine = !!me && (b.home === me.id || b.away === me.id)
          const p = playedPoints(b)
          const row = (
            <div className={cx('grid min-h-[68px] grid-cols-[1fr_auto_1fr] items-center gap-3 border-b px-5', mine ? 'border-transparent bg-ink text-night-950' : 'border-line')}>
              <span className="truncate text-[16px] font-semibold">{b.home ? nameOf(b.home) : '—'}</span>
              <span className="text-center">
                <span className="block font-display text-[20px] font-extrabold whitespace-nowrap">{pts(p.home)} – {pts(p.away)}</span>
                <span className={cx('block text-[13px]', mine ? 'text-night-700' : 'text-muted')}>{boardSub(b, me?.id, nameOf, status.label)}</span>
              </span>
              <span className="truncate text-right text-[16px] font-semibold">{b.away ? nameOf(b.away) : '—'}</span>
            </div>
          )
          const id = b.legIds.find((x) => x !== null)
          return <li key={b.board}>{linkBoards && id ? <Link to={`/matchs/${id}`}>{row}</Link> : row}</li>
        })}
      </ul>
    </>
  )
}
