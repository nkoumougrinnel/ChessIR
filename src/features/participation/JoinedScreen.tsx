/** Après la participation : « Tu es dans la saison » (une fois), ou l'attente de vérification. */
import { useChampionship } from '../../state/championship'
import { FeeFlow } from '../fee/FeeFlow'
import { useMyFee } from '../fee/useMyFee'
import { SEASON } from './season'
import { BigButton, HeroTitle, InfoRows, TextLink } from './ui'
import { OutlineLink } from '../tonight/parts'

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
      `À payer avant le ${SEASON.returningPayBy}`
    )
  return (
    <div className="pb-4">
      <HeroTitle tone="gold" title="Tu es dans la saison" />
      <div>
        <InfoRows
          rows={
            step === 'paid'
              ? [['Cotisation', fee], ['Premier match', SEASON.firstMatch], ['Ton adversaire', 'Annoncé samedi']]
              : [['Premier match', SEASON.firstMatch], ['Ton adversaire', 'Annoncé samedi'], ['Cotisation', fee]]
          }
        />
        <BigButton onClick={onStart}>C'est parti</BigButton>
        {step !== 'paid' && step !== 'declared' && <OutlineLink to="/cotisation">Payer maintenant</OutlineLink>}
        <Links />
      </div>
    </div>
  )
}

/** Nouveau joueur inscrit : la cotisation (payer, vérification, correction) ouvre le tirage. */
export function PendingScreen() {
  return <FeeFlow pending />
}
