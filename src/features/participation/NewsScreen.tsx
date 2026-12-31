/** Joueur de décembre : ce qui a changé dans l'app avant la saison de janvier. */
import { ArrowRight } from 'lucide-react'
import { BigButton, BigTitle, Lead, Note } from './ui'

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
    <div className="pt-10 pb-4 animate-rise">
      <BigTitle>Chess IR a changé</BigTitle>
      <Lead>Ton compte, ta note et tes distinctions sont toujours là.</Lead>
      <h2 className="mt-7 mb-1 text-[13px] font-semibold tracking-wide text-faint uppercase">Où tout se trouve</h2>
      <ul>
        {WHERE.map(([from, to]) => (
          <li key={from} className="flex min-h-[50px] items-center gap-3 border-t border-night-600 text-[15px]">
            <span className="flex-1 text-muted">{from}</span>
            <ArrowRight size={16} className="text-faint" aria-label="devient" />
            <span className="flex-1 text-right font-semibold">{to}</span>
          </li>
        ))}
        <li className="flex min-h-[50px] items-center gap-3 border-t border-night-600 text-[15px]">
          <span className="flex-1 font-semibold text-gold-300">Nouveau</span>
          <ArrowRight size={16} className="text-faint" aria-label="devient" />
          <span className="flex-1 text-right font-semibold">Ombres</span>
        </li>
      </ul>
      <BigButton onClick={onContinue}>Continuer</BigButton>
      <Note>Les règles ont changé aussi. Tu les retrouves toujours dans l'onglet Moi.</Note>
    </div>
  )
}
