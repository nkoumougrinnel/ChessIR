/**
 * Le Roi descend, à l'écran Ce soir (maquettes RoiAnnonce, RoiVue, RoiMonTour, RoiBattu, RoiPerdu).
 */
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { chessComProfile } from '../../lib/format'
import { InfoRows, Note, TextLink } from '../participation/ui'
import { whatsappLink } from '../participation/phone'
import { ShadowMask } from '../shadows/ShadowMask'
import { KING_PLACE, maskFor, maskNoun, placeLabel } from '../shadows/rules'
import { Band, ChessComButton, OutlineLink } from '../tonight/parts'
import { useOpponentPhone } from '../tonight/useOpponentPhone'
import { setWatching } from './api'
import type { King, KingItem } from './useKing'

/** Les rayons bleus des grands moments (comme NouveauMasque). */
export const RAYS = 'repeating-conic-gradient(from 0deg at 50% 36%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
const MASK = 44
const BIG = 190
const SHADOW_TOTAL = 12

const title = 'font-display text-[clamp(44px,14vw,56px)] leading-[.98] font-extrabold tracking-[-2px]'

/** Grand masque sur rayons, puis le titre (RoiAnnonce, RoiMonTour, RoiBattu). */
export function RaysBand({ place, children }: { place: number; children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex flex-col items-center px-5 pt-8 pb-8 text-center" style={{ background: RAYS }}>
      <ShadowMask place={place} size={BIG} />
      <h1 className={cx('mt-6', title)}>{children}</h1>
    </div>
  )
}

/** Une ligne de combat : masque, nom, « 12e Ombre », et à droite l'heure ou l'état. */
export function BoutRow({ b, right, tone }: { b: KingItem; right: string; tone?: 'gold' | 'muted' | 'win' }) {
  return (
    <li className="flex min-h-[76px] items-center gap-4 border-b border-line py-3">
      <ShadowMask place={b.place} size={MASK} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[18px] font-semibold">{b.shadowName}</span>
        <span className="block text-[15px] text-muted">{placeLabel(b.place)} Ombre</span>
      </span>
      <span className={cx('shrink-0 text-[18px] font-semibold', tone === 'gold' && 'text-gold-400', tone === 'muted' && 'text-muted', tone === 'win' && 'text-win')}>{right}</span>
    </li>
  )
}

/** Avant le premier combat du soir, pour tous (RoiAnnonce). */
export function KingAnnounce({ k }: { k: King }) {
  const { tournament } = useChampionship()
  const { session } = useAuth()
  async function toggle() {
    if (!tournament || !session) return
    await setWatching(tournament.id, session.user.id, !k.watching).then(k.reload, () => undefined)
  }
  return (
    <>
      <RaysBand place={KING_PLACE}>Le Roi descend</RaysBand>
      <ul className="mt-2">{k.tonight.map((b) => <BoutRow key={b.match_id} b={b} right={b.time} />)}</ul>
      {k.watching ? (
        <OutlineLink onClick={() => void toggle()}>Ne plus me prévenir</OutlineLink>
      ) : (
        <button type="button" onClick={() => void toggle()} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
          Me prévenir au début
        </button>
      )}
      {k.watching && <Note>Tu seras prévenu à chaque combat lancé.</Note>}
    </>
  )
}

/** Sur le téléphone du Roi, ses soirs de combat (RoiVue). */
export function KingView({ k }: { k: King }) {
  const current = k.tonight.find((b) => b.state === 'live') ?? k.tonight.find((b) => b.state === 'later') ?? null
  const phone = useOpponentPhone(current?.match_id)
  const left = k.tonight.filter((b) => b.state === 'live' || b.state === 'later').length
  const label = (b: KingItem): [string, 'gold' | 'muted' | undefined] =>
    b.state === 'held' ? ['Repoussée', 'muted'] : b.state === 'beaten' ? ['Bat le Roi', 'gold'] : b.state === 'live' ? ['Maintenant', 'gold'] : [b.time, undefined]
  return (
    <>
      <Band>
        <div className="flex items-center justify-between gap-3">
          <h1 className="whitespace-pre-line font-display text-[clamp(36px,11vw,46px)] leading-[1.02] font-extrabold tracking-[-1.5px]">
            {left > 1 ? `${left} Ombres\nà repousser` : left === 1 ? '1 Ombre\nà repousser' : 'Repoussées\npour ce soir'}
          </h1>
          <ShadowMask place={KING_PLACE} size={96} />
        </div>
      </Band>
      <ul className="mt-2">
        {k.tonight.map((b) => {
          const [right, tone] = label(b)
          return <BoutRow key={b.match_id} b={b} right={right} tone={tone} />
        })}
      </ul>
      {current?.match && (
        <ChessComButton match={current.match} opponentId={current.match.white_id} challenge>
          Défier {current.shadowName}
        </ChessComButton>
      )}
      {current && phone && <OutlineLink href={whatsappLink(phone)}>Écrire à {current.shadowName} sur WhatsApp</OutlineLink>}
      <Note>Blitz, 5 minutes. Tu as toujours les Noirs.</Note>
    </>
  )
}

/** Mon soir de combat contre le Roi, avant de jouer (RoiMonTour). */
export function KingMyTurn({ k, b }: { k: King; b: KingItem }) {
  return (
    <>
      <RaysBand place={KING_PLACE}>Bats le Roi</RaysBand>
      <InfoRows
        rows={[
          ['Ton heure', b.time],
          ['Tu as', 'Les Blancs'],
          ['La partie', 'Blitz, 5 minutes'],
          ['Si tu gagnes', 'Une part de la Prime du Roi'],
        ]}
      />
      {b.match && (
        <ChessComButton match={b.match} opponentId={b.match.black_id} challenge>
          Défier {k.kingName}
        </ChessComButton>
      )}
      <Note>Si tu perds, tu gardes ton masque.</Note>
      <div className="mt-2 flex justify-center"><TextLink to="/roi">Voir les {k.bouts.length} combats</TextLink></div>
    </>
  )
}

/** Après mon combat : je l'ai battu (RoiBattu), ou il tient bon (RoiPerdu). */
export function KingAfter({ k, b }: { k: King; b: KingItem }) {
  const { profiles } = useChampionship()
  const beaten = `${k.score.shadows} sur ${SHADOW_TOTAL}`
  const gameId = b.match?.chesscom_game_id
  const kingUser = k.kingId ? profiles.get(k.kingId)?.chesscom_username : null
  const gameUrl = gameId ? `https://www.chess.com/game/live/${gameId}` : kingUser ? chessComProfile(kingUser) : null
  if (b.state === 'beaten')
    return (
      <>
        <RaysBand place={b.place}>Tu as battu le Roi</RaysBand>
        <InfoRows rows={[['Ombres qui l’ont battu', beaten], ['Prime du Roi', 'Tu as gagné ta part']]} />
        <Link to={`/partager/resultat/${b.match_id}`} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Partager ma victoire</Link>
        <div className="mt-4 flex justify-center"><TextLink to="/roi">Voir les {k.bouts.length} combats</TextLink></div>
      </>
    )
  return (
    <>
      <div className="-mx-4 flex flex-col items-center bg-night-800 px-5 pt-8 pb-8 text-center">
        <ShadowMask place={KING_PLACE} size={BIG} />
        <h1 className={cx('mt-6', title)}>Le Roi tient bon</h1>
      </div>
      <InfoRows rows={[['Ton masque', `Tu gardes ${maskNoun(maskFor(b.place).name)}`], ['Ombres qui l’ont battu', beaten]]} />
      <Link to="/roi" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir les {k.bouts.length} combats</Link>
      {gameUrl && <div className="mt-4 flex justify-center"><TextLink href={gameUrl}>Voir la partie sur Chess.com</TextLink></div>}
    </>
  )
}
