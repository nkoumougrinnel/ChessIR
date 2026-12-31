/** Joueur de décembre : ce qui a changé dans l'app avant la saison de janvier. */
import { ArrowRight } from 'lucide-react'
import { BigButton, HeroTitle, Note } from './ui'

/** Ancien onglet → nouvel onglet (la nouvelle navigation arrive avec la saison). */
const WHERE: Array<[string, string]> = [
  ['Accueil', 'Ce soir'],
  ['Arène', 'Ce soir'],
  ['Mes matchs', 'Moi'],
  ['Profil', 'Moi'],
  ['Classement', 'Classement'],
]

export function NewsScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="pb-4">
      <HeroTitle title="Chess IR a changé" lead="Ton compte, ta note et tes distinctions sont toujours là." />
      <h2 className="mt-5 mb-2 font-display text-[18px] font-bold">Où tout se trouve</h2>
      <ul>
        {WHERE.map(([from, to]) => (
          <li key={from} className="flex min-h-[50px] items-center gap-3 border-t border-line text-[15px]">
            <span className="w-[44%] text-muted">{from}</span>
            <ArrowRight size={16} aria-label="devient" />
            <span className="flex-1 font-semibold">{to}</span>
          </li>
        ))}
        <li className="flex min-h-[50px] items-center gap-3 border-t border-line text-[15px]">
          <span className="w-[44%] font-semibold text-gold-400">Nouveau</span>
          <ArrowRight size={16} className="text-gold-400" aria-label="devient" />
          <span className="flex-1 font-semibold text-gold-400">Ombres</span>
        </li>
      </ul>
      <BigButton onClick={onContinue}>Continuer</BigButton>
      <Note>Les règles ont changé aussi. Tu les retrouves toujours dans l'onglet Moi.</Note>
    </div>
  )
}
