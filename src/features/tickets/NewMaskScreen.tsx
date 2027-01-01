/** « Tu deviens Ombre de la Lune » : après un duel gagné par le défiant (maquette NouveauMasque). */
import { useNavigate } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { InfoRows, BigButton, TextLink } from '../participation/ui'
import { cx } from '../../components/ui'
import { useMomentOnce } from '../../components/Moment'
import { GlowMask } from '../shadows/GlowMask'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'

/** Les rayons bleus derrière le masque, avec les couleurs du thème. */
const RAYS = 'repeating-conic-gradient(from 0deg at 50% 36%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
const MASK = 230

export function NewMaskScreen({ matchId, opponentId }: { matchId: string; opponentId: string }) {
  const { nameOf, profileOf } = useChampionship()
  const { myPlace, rows } = useShadows()
  const navigate = useNavigate()
  // Le plus beau moment de l'app : le masque apparaît, ses yeux s'allument, les rayons s'ouvrent, puis le nom.
  const { play, skip } = useMomentOnce(`mask:${matchId}`)
  if (myPlace === null || myPlace === 0) return null
  const mask = maskFor(myPlace).name
  const theirPlace = rows.find((r) => r.profile_id === profileOf(opponentId)?.id)?.place ?? null

  return (
    <>
      <div onClick={play ? skip : undefined} className="relative -mx-4 overflow-hidden bg-night-950 px-5 pt-16 pb-6 text-center">
        <div aria-hidden className={cx('absolute inset-0', play && 'animate-rays-open')} style={{ background: RAYS, transformOrigin: '50% 36%' }} />
        <GlowMask place={myPlace} size={MASK} className={cx('mx-auto w-fit', play && 'animate-mask-in')} glow={play ? 'animate-glow' : undefined} />
        <h1 className={cx('relative mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]', play && 'animate-name-in')}>Tu deviens {mask}</h1>
      </div>
      <InfoRows
        rows={[
          ['Tu as battu', nameOf(opponentId)],
          ['Il porte maintenant', theirPlace !== null ? maskFor(theirPlace).name : 'Plus de masque'],
        ]}
      />
      <BigButton onClick={() => navigate('/partager/masque')}>Partager mon masque</BigButton>
      <div className="mt-2 flex justify-center">
        <TextLink to="/ombres">Voir les Ombres</TextLink>
      </div>
    </>
  )
}
