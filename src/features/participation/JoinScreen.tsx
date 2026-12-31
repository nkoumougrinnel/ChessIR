/** « Tu joues en janvier ? » : revient à chaque ouverture tant que le joueur n'a pas participé. */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, Spinner } from '../../components/ui'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { joinSeason } from './api'
import { SEASON } from './season'
import { BigButton, BigTitle, Hero, InfoRows, Lead, Note, TextLink } from './ui'

const AGE_NOTE = `Saison réservée aux ${SEASON.minimumAge} ans et plus.`

export function JoinScreen({ returning, previousRank, onJoined }: { returning: boolean; previousRank: number | null; onJoined: () => Promise<void> }) {
  const { tournament } = useChampionship()
  const { myPlace } = useShadows()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function join() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      await joinSeason(tournament.id)
      await onJoined()
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  return (
    <div className="pb-4">
      <Hero className="h-[34dvh] min-h-48" />
      <div className="pt-7 animate-rise">
        <BigTitle>{returning ? `Tu rejoues en ${SEASON.name} ?` : `Tu joues en ${SEASON.name} ?`}</BigTitle>
        <Lead>
          {returning && previousRank ? `Tu as fini à la ${previousRank === 1 ? '1re' : `${previousRank}e`} place en décembre.` : 'La saison commence dimanche.'}
        </Lead>
        <InfoRows
          rows={
            returning
              ? [
                  ...(myPlace !== null ? [['Tu commences', maskFor(myPlace).name] as [string, string]] : []),
                  ['Premier match', SEASON.firstMatch],
                  ['Cotisation', `${SEASON.fee}, avant le ${SEASON.returningPayBy}`],
                ]
              : [
                  ['Dates', SEASON.dates],
                  ['Rythme', SEASON.rhythm],
                  ['Cotisation', SEASON.fee],
                ]
          }
        />
        <div className="mt-4">
          <ErrorBox>{error}</ErrorBox>
          {error && /Chess\.com/.test(error) && (
            <div className="text-center">
              <TextLink to="/profil/modifier">Ajouter mon pseudo Chess.com</TextLink>
            </div>
          )}
        </div>
        <BigButton onClick={join} disabled={busy || !tournament}>
          {busy ? <Spinner className="text-night-950" /> : returning ? 'Oui, je participe' : 'Participer et payer'}
        </BigButton>
        <Note>{returning ? 'Tu joues tout de suite, tu paies dans la semaine.' : 'Tu joues dès que ta cotisation est vérifiée.'}</Note>
        <Note>{AGE_NOTE}</Note>
        <div className="mt-2 text-center">
          <TextLink to="/regles">Lire les règles</TextLink>
        </div>
      </div>
    </div>
  )
}
