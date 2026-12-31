/** Le rappel discret de « Ce soir » : un bandeau clair posé sur la barre d'onglets, jusqu'à la date limite. */
import { Link } from 'react-router-dom'
import { SEASON } from '../participation/season'
import { eveningClock } from '../tonight/clock'
import { showFeeReminder } from './rules'
import { useMyFee } from './useMyFee'

export function FeeReminder() {
  const { step, loading } = useMyFee()
  if (loading || !showFeeReminder(step, eveningClock(new Date()).date, SEASON.returningPayByDate)) return null
  const refused = step === 'refused'
  return (
    <>
    {/* Place réservée en bas de page, pour que le bandeau fixe ne cache rien. */}
    <div className="h-20" aria-hidden />
    {/* Juste au-dessus de la barre d'onglets (min-h-14 + sa bordure), sur la largeur de la colonne. */}
    <Link
      to="/cotisation"
      className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-20 mx-auto flex min-h-[64px] max-w-lg items-center gap-3 bg-ink px-5 py-3 text-night-950"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{refused ? 'Paiement introuvable' : 'Cotisation à payer'}</span>
        <span className="block text-[15px] text-night-700">
          {refused ? 'Corrige la référence de ton paiement' : `Avant le ${SEASON.returningPayBy}, pour rester au tirage`}
        </span>
      </span>
      <span className="shrink-0 text-[17px] font-semibold underline underline-offset-4">{refused ? 'Corriger' : 'Payer'}</span>
    </Link>
    </>
  )
}
