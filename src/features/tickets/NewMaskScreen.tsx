/** « Tu deviens Ombre de la Lune » : après un duel gagné par le défiant (maquette NouveauMasque). */
import { useChampionship } from '../../state/championship'
import { useToast } from '../../components/ui'
import { InfoRows, BigButton, TextLink } from '../participation/ui'
import { ShadowMask } from '../shadows/ShadowMask'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'

/** Les rayons bleus derrière le masque, avec les couleurs du thème. */
const RAYS = 'repeating-conic-gradient(from 0deg at 50% 36%, var(--color-night-800) 0deg 9deg, var(--color-night-600) 9deg 18deg)'
const MASK = 230

export function NewMaskScreen({ opponentId }: { opponentId: string }) {
  const { nameOf, profileOf } = useChampionship()
  const { myPlace, rows } = useShadows()
  const { toast, toastNode } = useToast()
  if (myPlace === null || myPlace === 0) return null
  const mask = maskFor(myPlace).name
  const theirPlace = rows.find((r) => r.profile_id === profileOf(opponentId)?.id)?.place ?? null

  async function share() {
    const text = `Je deviens ${mask} sur Chess IR.`
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.origin })
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`)
        toast('Texte copié : colle-le où tu veux')
      }
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  return (
    <>
      <div className="-mx-4 -mt-16 flex flex-col items-center px-5 pt-20 pb-6 text-center" style={{ background: RAYS }}>
        <ShadowMask place={myPlace} size={MASK} />
        <h1 className="mt-6 font-display text-[clamp(40px,13vw,52px)] leading-[1] font-extrabold tracking-[-2px]">Tu deviens {mask}</h1>
      </div>
      <InfoRows
        rows={[
          ['Tu as battu', nameOf(opponentId)],
          ['Il porte maintenant', theirPlace !== null ? maskFor(theirPlace).name : 'Plus de masque'],
        ]}
      />
      <BigButton onClick={() => void share()}>Partager mon masque</BigButton>
      <div className="mt-2 flex justify-center">
        <TextLink to="/ombres">Voir les Ombres</TextLink>
      </div>
      {toastNode}
    </>
  )
}
