/** Morceaux de la fiche d'un match : les deux joueurs, les lignes de comparaison. */
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Share } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { Avatar, cx } from '../../components/ui'
import type { Outcome } from '../../lib/format'
import { ShadowMask } from '../shadows/ShadowMask'
import { OUTCOME_LETTER, shadowLabel } from './rules'

const MASK = 96
const COLOR = { white: 'Blancs', black: 'Noirs' } as const

function Side({ participantId, color, place, right }: { participantId: string; color: 'white' | 'black'; place: number | null; right?: boolean }) {
  const { profileOf, avatarOf } = useChampionship()
  const p = profileOf(participantId)
  return (
    <div className={cx('flex min-w-0 flex-1 flex-col', right ? 'items-end text-right' : 'items-start')}>
      <div className="grid h-[104px] place-items-center">
        {place != null ? (
          <ShadowMask place={place} size={MASK} />
        ) : (
          <Avatar name={p?.display_name ?? '?'} color={p?.avatar_color} size={MASK} src={avatarOf(p?.id)} />
        )}
      </div>
      <p className="mt-3 w-full truncate font-display text-[clamp(22px,7vw,30px)] font-extrabold tracking-[-1px]">{p?.display_name}</p>
      <p className="text-[15px] text-muted">
        {shadowLabel(place)}, {COLOR[color]}
      </p>
    </div>
  )
}

export function SheetHeader({
  whiteId,
  blackId,
  placeOf,
  onShare,
}: {
  whiteId: string
  blackId: string
  placeOf: (participantId: string) => number | null
  onShare?: () => void
}) {
  const navigate = useNavigate()
  return (
    <div className="-mx-4 -mt-4 bg-night-800 px-5 pt-3 pb-7">
      <div className="flex h-12 items-center justify-between">
        <button onClick={() => navigate(-1)} className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
          <ChevronLeft size={26} />
        </button>
        {onShare && (
          <button onClick={onShare} className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Partager le match">
            <Share size={22} />
          </button>
        )}
      </div>
      <div className="mt-2 flex items-start gap-3">
        <Side participantId={whiteId} color="white" place={placeOf(whiteId)} />
        <p className="mt-11 shrink-0 font-display text-[17px] font-bold text-muted">contre</p>
        <Side participantId={blackId} color="black" place={placeOf(blackId)} right />
      </div>
    </div>
  )
}

export function CompareRow({ label, left, right }: { label: string; left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid min-h-[54px] grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-night-700">
      <span className="font-display text-[19px] font-bold">{left}</span>
      <span className="text-center text-[15px] text-muted">{label}</span>
      <span className="text-right font-display text-[19px] font-bold">{right}</span>
    </div>
  )
}

export function Form({ outcomes, right }: { outcomes: Outcome[]; right?: boolean }) {
  if (!outcomes.length) return <span className="text-[15px] font-normal text-muted">—</span>
  return (
    <span className={cx('flex gap-1.5', right && 'justify-end')}>
      {outcomes.map((o, i) => (
        <span
          key={i}
          className={cx(
            'grid size-7 place-items-center rounded-[7px] text-[13px] font-bold',
            o === 'win' ? 'bg-ink text-night-950' : o === 'draw' ? 'bg-night-600 text-ink' : 'border-2 border-ink text-ink',
          )}
          aria-label={o === 'win' ? 'Victoire' : o === 'draw' ? 'Nulle' : 'Défaite'}
        >
          {OUTCOME_LETTER[o]}
        </span>
      ))}
    </span>
  )
}
