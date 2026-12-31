/** Après la participation : « Tu es dans la saison » (une fois), ou l'attente de vérification. */
import { useChampionship } from '../../state/championship'
import { useAuth } from '../../state/auth'
import { SEASON } from './season'
import { BigButton, BigTitle, Hero, InfoRows, Note, TextLink } from './ui'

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
  const { session } = useAuth()
  const { participants } = useChampionship()
  const paid = participants.find((p) => p.profile_id === session?.user.id)?.fee_paid ?? false
  return (
    <div className="pb-4">
      <Hero tone="gold" className="h-[34dvh] min-h-48" />
      <div className="pt-7 animate-rise">
        <BigTitle>Tu es dans la saison</BigTitle>
        <InfoRows
          rows={[
            ['Cotisation', paid ? 'Payée' : `À payer avant le ${SEASON.returningPayBy}`],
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

export function PendingScreen() {
  return (
    <div className="pb-4">
      <Hero className="h-[30dvh] min-h-44" />
      <div className="pt-7 animate-rise">
        <BigTitle>Inscription reçue</BigTitle>
        <InfoRows
          rows={[
            ['Cotisation', SEASON.fee],
            ['Ton statut', 'Vérification en cours'],
            ['Premier match', SEASON.firstMatch],
          ]}
        />
        <Note>Tu entres au tirage dès que l'organisateur a vérifié ta cotisation.</Note>
        <Links />
      </div>
    </div>
  )
}
