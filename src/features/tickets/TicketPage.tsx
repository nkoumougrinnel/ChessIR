/** « Tu as gagné un ticket » : le ticket ouvert, choisi ou expiré (maquette Ticket). */
import { Link } from 'react-router-dom'
import { Ticket } from 'lucide-react'
import { EmptyState, ErrorBox, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { placeLabel } from '../shadows/rules'
import { TextLink } from '../participation/ui'
import { TonightHeader } from '../tonight/parts'
import { BigTicket } from './TicketCard'
import { deadlineLabel, KIND_NAME, whenLabel, type TicketKind } from './rules'
import { useDuelNight } from './useDuelNight'
import { useHoursOn } from '../tonight/useHours'

/** Le masque dessiné sur le ticket : la première place qu'il peut viser. */
const CARD_MASK: Record<TicketKind, number> = { inter_low: 7, inter_high: 1, border: 4, awake: 7 }

export default function TicketPage() {
  const { startOn } = useHoursOn()
  const night = useDuelNight()
  const { profiles } = useChampionship()
  if (night.loading) return <PageLoader />
  const t = night.ticket
  return (
    <div className="-mx-4 -mb-32 min-h-[100dvh] bg-night-800 px-5 pb-32">
      <TonightHeader now={Date.now()} />
      {night.error && <ErrorBox>Impossible de charger ton ticket. Vérifie ta connexion.</ErrorBox>}
      {!t && !night.error && (
        <div className="pt-10">
          <EmptyState icon={Ticket} title="Pas de ticket en ce moment">
            Gagne 2 de tes 3 derniers matchs : l'organisateur envoie les tickets la veille des duels du mercredi et du samedi.
          </EmptyState>
        </div>
      )}
      {t && (
        <>
          <h1 className="mt-4 font-display text-[clamp(44px,14.5vw,58px)] leading-[.95] font-extrabold tracking-[-2.5px]">
            {night.status === 'chosen' ? 'Ton duel' : night.status === 'expired' ? 'Ticket expiré' : 'Tu as gagné un ticket'}
          </h1>
          <BigTicket
            name={KIND_NAME[t.kind]}
            title={
              night.status === 'chosen' && t.target_profile ? (
                <>Contre {profiles.get(t.target_profile)?.display_name ?? 'ton Ombre'}</>
              ) : (
                <>Un duel contre une Ombre</>
              )
            }
            place={t.target_place ?? CARD_MASK[t.kind]}
            left={[`Le duel, ${whenLabel(t.play_date, night.today)}`, startOn(t.play_date)]}
            right={night.status === 'chosen' ? ['Pour la place', placeLabel(t.target_place!)] : ['À choisir avant', deadlineLabel(t.kind)]}
            foot={`Gagné avec ${t.wins} victoire${t.wins > 1 ? 's' : ''} sur ${t.played} match${t.played > 1 ? 's' : ''}`}
          />
          {night.status === 'open' && (
            <>
              <Link to="/ombres" className="btn mt-6 h-[58px] w-full rounded-[14px] bg-ink font-display text-[20px] font-bold text-night-950">
                Choisir mon Ombre
              </Link>
              <div className="mt-2 flex justify-center">
                <TextLink to="/">Plus tard</TextLink>
              </div>
            </>
          )}
          {night.status === 'chosen' && (
            <p className="mt-6 text-[17px] leading-snug">Tu as les Blancs. Si tu gagnes, tu prends sa place ; une nulle lui laisse son masque.</p>
          )}
          {night.status === 'expired' && (
            <p className="mt-6 text-[17px] leading-snug text-muted">Tu n'as pas choisi d'Ombre avant {deadlineLabel(t.kind) === 'Midi' ? 'midi' : '10 h'}. Le prochain ticket se gagne sur tes 3 derniers matchs.</p>
          )}
        </>
      )}
    </div>
  )
}
