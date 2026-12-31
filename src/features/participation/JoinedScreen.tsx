/** Après la participation : « Tu es dans la saison » (une fois), ou l'attente de vérification. */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { FeeFlow } from '../fee/FeeFlow'
import { useMyFee } from '../fee/useMyFee'
import { SEASON } from './season'
import { BigButton, BigTitle, Hero, InfoRows, TextLink } from './ui'

function Links() {
  const { whatsappUrl } = useChampionship()
  return (
    <div className="mt-2 flex flex-wrap justify-center gap-x-4">
      <TextLink to="/regles">Lire les règles</TextLink>
      {whatsappUrl && <TextLink href={whatsappUrl}>Groupe WhatsApp</TextLink>}
    </div>
  )
}

export function WelcomeInScreen({ onStart }: { onStart: () => void }) {
  const { step } = useMyFee()
  const fee =
    step === 'paid' ? 'Payée' : step === 'declared' ? 'En vérification' : (
      <Link to="/cotisation" className="underline underline-offset-4">À payer avant le {SEASON.returningPayBy}</Link>
    )
  return (
    <div className="pb-4">
      <Hero tone="gold" className="h-[34dvh] min-h-48" />
      <div className="pt-7 animate-rise">
        <BigTitle>Tu es dans la saison</BigTitle>
        <InfoRows
          rows={[
            ['Cotisation', fee],
            ['Premier match', SEASON.firstMatch],
            ['Ton adversaire', 'Annoncé samedi'],
          ]}
        />
        <BigButton onClick={onStart}>C'est parti</BigButton>
        <Links />
      </div>
    </div>
  )
}

/** Nouveau joueur inscrit : la cotisation (payer, vérification, correction) ouvre le tirage. */
export function PendingScreen() {
  return <FeeFlow pending />
}
