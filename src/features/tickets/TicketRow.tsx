/** Une ligne de l'écran d'envoi : masque, « Germain, 2e », victoires, qui il peut défier. */
import type { ReactNode } from 'react'
import { Knight } from '../../components/Knight'
import { placeLabel } from '../shadows/rules'
import { ShadowMask } from '../shadows/ShadowMask'
import { formLine, targetsLine, type TicketKind } from './rules'

const MASK = 44

export function TicketRow({ kind, name, place, wins, played, action }: {
  kind: TicketKind
  name: string
  place: number | null
  wins: number
  played: number
  action?: ReactNode
}) {
  return (
    <div className="flex items-center gap-4 py-4">
      <span className="grid size-11 shrink-0 place-items-center">
        {place === null ? <Knight size={MASK - 8} /> : <ShadowMask place={place} size={MASK} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-semibold">
          {name}, {place === null ? 'Éveillé' : placeLabel(place)}
        </p>
        <p className="text-[15px] text-muted">{formLine(wins, played)}</p>
        <p className="text-[15px] text-muted">{targetsLine(kind, place)}</p>
      </div>
      {action}
    </div>
  )
}
