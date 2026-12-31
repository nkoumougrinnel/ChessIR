/** Bande dorée en bas des Ombres quand j'ai un ticket ouvert : « Ton ticket · Touche une Ombre libre ». */
import { deadlineLabel, type TicketKind } from '../tickets/rules'

export function TicketStrip({ kind, anyFree }: { kind: TicketKind; anyFree: boolean }) {
  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 mt-0 flex min-h-[64px] items-center justify-between gap-3 bg-gold-400 px-7 text-night-950">
      <div>
        <p className="font-display text-[22px] font-extrabold">Ton ticket</p>
        <p className="text-[15px]">Expire à {deadlineLabel(kind) === 'Midi' ? 'midi' : '10 h'}</p>
      </div>
      <p className="text-right text-[16px] font-semibold">{anyFree ? 'Touche une Ombre libre' : 'Aucune Ombre libre pour l’instant'}</p>
    </div>
  )
}
