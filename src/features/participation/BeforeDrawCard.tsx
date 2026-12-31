/** Sur l'Accueil, entre l'inscription et le premier tirage. */
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { SEASON } from './season'
import { InfoRows, TextLink } from './ui'

const today = () => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

export function BeforeDrawCard() {
  const { myPlace } = useShadows()
  return (
    <section className="card px-5 pt-5 pb-3 animate-rise">
      <p className="text-[13px] font-medium text-faint first-letter:uppercase">{today()}</p>
      <h2 className="mt-1 font-display text-[30px] leading-tight font-extrabold tracking-[-1px]">La saison arrive</h2>
      <p className="mt-1 text-[15px] text-muted">Ton adversaire est annoncé samedi soir.</p>
      <InfoRows
        rows={[
          ['Premier match', SEASON.firstMatch],
          ['Tu es', myPlace === null ? 'Éveillé, sans masque' : maskFor(myPlace).name],
        ]}
      />
      <div className="flex flex-wrap justify-center gap-x-4">
        <TextLink to="/ombres">Voir les 12 Ombres</TextLink>
        <TextLink to="/regles">Lire les règles</TextLink>
      </div>
    </section>
  )
}
