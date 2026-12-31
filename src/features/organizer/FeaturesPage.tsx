/** Organisateur : allumer ou éteindre une fonction pour tous les joueurs (maquette Fonctions). */
import { PageHeader } from '../../components/ui'
import { FeatureSwitch } from './FeatureSwitch'
import { InfoLink, OrgaTitle } from './parts'

export default function FeaturesPage() {
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <OrgaTitle>Fonctions</OrgaTitle>
      <p className="mt-3 mb-3 text-[16px] leading-snug text-muted">Éteinte, elle disparaît de l’app pour tous les joueurs. Personne ne perd ses jetons.</p>
      <div className="border-b border-line">
        <FeatureSwitch feature="tokens" label="Jetons" sub="On en gagne en jouant" />
        <FeatureSwitch feature="shop" label="Boutique" sub="On les dépense" />
        <FeatureSwitch feature="bets" label="Mises" sub="Sur les duels pour un titre" />
        <FeatureSwitch feature="joker" label="Joker de report" sub="Un par mois, avant 18 h" />
      </div>
      {/* Retirer une phrase de défi : le geste de la boutique que l'organisateur garde sous la main. */}
      <div className="mt-8 border-b border-line">
        <InfoLink label="Phrases de défi" value="Retirer une phrase" to="/organiser/phrases" />
      </div>
    </div>
  )
}
