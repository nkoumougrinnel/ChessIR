/** Premier écran d'un visiteur : ce qu'est Chess IR, puis créer un compte ou se connecter. */
import { BigButton, BigTitle, Hero, InfoRows, Lead } from '../participation/ui'

export function WelcomeScreen({ onSignup, onLogin }: { onSignup: () => void; onLogin: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col px-4">
      <Hero className="h-[38dvh] min-h-52" />
      <div className="flex flex-1 flex-col pt-7 pb-8 animate-rise">
        <BigTitle>Bienvenue</BigTitle>
        <Lead>Chess IR, c'est le championnat d'échecs qui se joue le soir.</Lead>
        <InfoRows
          rows={[
            ['Tes matchs', '3 soirs par semaine'],
            ['Ton but', 'Le podium du mois'],
            ['À battre', 'Les 12 Ombres'],
          ]}
        />
        <div className="mt-auto">
          <BigButton onClick={onSignup}>Créer mon compte</BigButton>
          <button type="button" onClick={onLogin} className="btn-ghost mt-3 h-[52px] w-full rounded-[14px] text-[17px]">
            J'ai déjà un compte
          </button>
        </div>
      </div>
    </div>
  )
}
