/**
 * Les écrans du duel de fin de saison, pour les deux joueurs :
 * TuEsElu, EluDuel / TitreAttaque, OmbreDefiee / TitreDefense, EluGagne, EluPerd, OmbreTombe.
 */
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { InfoRows, Note, TextLink } from '../participation/ui'
import { whatsappLink } from '../participation/phone'
import { ShadowMask } from '../shadows/ShadowMask'
import { maskFor, maskNoun } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { theTeam } from '../teams/night'
import { teamOf } from '../teams/rules'
import { useTeamWeek } from '../teams/useTeamWeek'
import { Band, ChessComButton, OutlineLink, Sub } from '../tonight/parts'
import { useOpponentPhone } from '../tonight/useOpponentPhone'
import type { TonightMatch } from '../tonight/useTonight'
import { useNextMatch } from './useNextMatch'
import { choiceLine } from './rules'
import type { TitleNight } from './useTitleNight'
import { hourLabel, hoursOf } from '../tonight/clock'

/** Les rayons bleus des grands moments (comme NouveauMasque). */
const RAYS = 'repeating-conic-gradient(from 0deg at 50% 36%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
const BIG_MASK = 230
const MASK = 120
const duelsLink = (night: TitleNight, done = false) => (
  <div className="mt-4 flex justify-center">
    <TextLink to={`/duels-fin/${night.round}`}>{done ? `Voir les ${night.duels.length} résultats` : `Voir les ${night.duels.length} duels`}</TextLink>
  </div>
)

/** Le vote a désigné l'élu : il choisit qui défier avant 15 h (maquette TuEsElu). */
export function ChosenScreen({ team, picked }: { team: number; picked: boolean }) {
  return (
    <>
      <div className="-mx-4 flex flex-col items-center px-5 pt-10 pb-10 text-center" style={{ background: RAYS }}>
        <ShadowMask place={team} size={MASK * 1.6} />
        <h1 className="mt-6 font-display text-[clamp(44px,14vw,56px)] leading-[.98] font-extrabold tracking-[-2px]">
          {`${theTeam(team, true)} t’a choisi`}
        </h1>
      </div>
      <p className="mt-6 text-[18px] leading-snug">Ce soir, tu défies une Ombre basse. Si tu gagnes, son masque est à toi.</p>
      <Link to="/duels-fin/elus/choix" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">{picked ? 'Changer mon ordre' : 'Choisir qui défier'}</Link>
      <Note>{picked ? 'Ton ordre est enregistré. Réponse à 15 h.' : 'Avant 15 h. Sinon, l’app choisit pour toi.'}</Note>
    </>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Avant l'heure : j'attaque (maquettes EluDuel, TitreAttaque) ou je défends (OmbreDefiee, TitreDefense). */
export function DuelEve({ tm, night }: { tm: TonightMatch; night: TitleNight }) {
  const { nameOf } = useChampionship()
  const { teams } = useTeamWeek()
  const phone = useOpponentPhone(tm.match.id)
  const d = night.myDuel!
  const attackerTeam = teams.find((t) => t.members.includes(tm.opponentId))?.number
  const round = night.round!
  const name = nameOf(tm.opponentId)
  const attack = tm.color === 'white'
  const place = d.target_place
  const noun = maskNoun(maskFor(place).name)
  const title = attack ? `${hourLabel(hoursOf(tm.round).start)}, ${noun}` : round === 'elus' ? 'Garde ton masque' : `Garde ${noun}`
  const sub = attack
    ? `Tu défies ${name}, ${choiceLine(night.myPicks, place)}.`
    : round === 'elus'
      ? `L’élu ${attackerTeam ? teamOf(attackerTeam) : 'd’une équipe'} te défie ce soir, ${hourLabel(hoursOf(tm.round).start)}.`
      : `${name}, ${maskFor(d.attacker_place ?? place).name}, te défie à ${hourLabel(hoursOf(tm.round).start)}.`
  const rows: Array<[string, string]> = attack
    ? [
        ['Tu as', 'Les Blancs'],
        ['Si tu gagnes', round === 'elus' ? 'Tu prends son masque' : 'Vous échangez vos masques'],
        ['En cas de nulle', round === 'elus' ? 'Il le garde' : `Il garde ${noun}`],
      ]
    : round === 'elus'
      ? [['Ton adversaire', name], ['Tu as', 'Les Noirs'], ['Une nulle', 'Te suffit']]
      : [['Tu as', 'Les Noirs'], ['Une nulle', 'Te suffit'], ['Si tu perds', `Tu deviens ${d.attacker_place}e Ombre`]]
  return (
    <>
      <Band>
        <ShadowMask place={place} size={MASK} />
        <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[.98] font-extrabold tracking-[-2px]">{title}</h1>
        <Sub>{sub}</Sub>
      </Band>
      <InfoRows rows={rows} />
      <ChessComButton match={tm.match} opponentId={tm.opponentId} challenge>
        Défier maintenant
      </ChessComButton>
      {phone && <OutlineLink href={whatsappLink(phone)}>Écrire à {name} sur WhatsApp</OutlineLink>}
      {duelsLink(night)}
    </>
  )
}

/** Après le duel : l'élu gagne (EluGagne), perd (EluPerd), ou l'Ombre basse tombe (OmbreTombe). */
export function DuelAfter({ tm, night }: { tm: TonightMatch; night: TitleNight }) {
  const { nameOf } = useChampionship()
  const { myPlace } = useShadows()
  const d = night.myDuel!
  const round = night.round!
  const next = useNextMatch(night.window!.play_date)
  const won = tm.match.result === 'white_win'
  const name = nameOf(tm.opponentId)
  const nextRow: Array<[string, string]> = next ? [['Ton prochain match', next]] : []

  if (tm.color === 'white' && won && myPlace)
    return (
      <>
        <div className="-mx-4 flex flex-col items-center px-5 pt-12 pb-6 text-center" style={{ background: RAYS }}>
          <ShadowMask place={myPlace} size={BIG_MASK} />
          <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]">Tu deviens {maskFor(myPlace).name}</h1>
        </div>
        <InfoRows rows={[['Tu as battu', name], ...(round === 'elus' ? [['Mercredi 27', 'Tu défies une Ombre haute'] as [string, string]] : nextRow)]} />
        <Link to="/partager/masque" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Partager mon masque</Link>
        {duelsLink(night, true)}
      </>
    )
  if (tm.color === 'white')
    return (
      <>
        <div className="-mx-4 flex flex-col items-center bg-night-800 px-5 pt-12 pb-8 text-center">
          <ShadowMask place={d.target_place} size={BIG_MASK * 0.8} />
          <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]">{cap(maskNoun(maskFor(d.target_place).name))} t’échappe</h1>
        </div>
        <InfoRows rows={[['Il garde son masque', name], ...nextRow]} />
        <Link to={`/duels-fin/${round}`} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir les {night.duels.length} résultats</Link>
        <div className="mt-4 flex justify-center"><TextLink to="/classement">Voir le classement</TextLink></div>
      </>
    )
  // L'Ombre basse battue par un élu n'a plus de masque.
  return (
    <>
      <div className="-mx-4 flex flex-col items-center bg-night-800 px-5 pt-12 pb-8 text-center">
        <ShadowMask place={d.target_place} size={BIG_MASK * 0.8} className="opacity-45" />
        <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]">Tu n’as plus de masque</h1>
      </div>
      <InfoRows rows={[[`${cap(maskNoun(maskFor(d.target_place).name))} est à`, name], ...nextRow]} />
      <Link to="/ombres" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir les Ombres</Link>
      {duelsLink(night, true)}
    </>
  )
}

