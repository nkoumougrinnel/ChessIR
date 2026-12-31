/** Sur l'Accueil, entre l'inscription et le premier tirage. */
import { Link } from 'react-router-dom'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { SEASON } from './season'
import { InfoRows } from './ui'
import { OutlineLink } from '../tonight/parts'

export function BeforeDrawCard() {
  const { myPlace } = useShadows()
  return (
    <>
      {/* Bandeau prolongé par l'en-tête de « Ce soir », le soleil qui se lève en bas (maquette PasTirage). */}
      <div className="relative -mx-4 min-h-[44dvh] overflow-hidden bg-night-800 px-5 pt-2 pb-24 animate-rise">
        <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-[.95] font-extrabold tracking-[-2.5px]">
          La saison
          <br />
          arrive
        </h1>
        <p className="mt-3 max-w-[260px] text-[17px] leading-snug text-muted">Ton adversaire est annoncé samedi soir.</p>
        <span aria-hidden className="absolute -bottom-24 left-[40%] size-48 rounded-full bg-gold-400" />
      </div>
      <InfoRows
        rows={[
          ['Premier match', SEASON.firstMatch],
          ['Tu es', myPlace === null ? 'Éveillé, sans masque' : maskFor(myPlace).name],
        ]}
      />
      <Link to="/ombres" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
        Voir les 12 Ombres
      </Link>
      <OutlineLink to="/regles">Lire les règles</OutlineLink>
    </>
  )
}
