/** /installer : installer l'app sur l'écran d'accueil (écran Installer). */
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useInstall } from '../../lib/pwa'
import { BigButton } from '../participation/ui'

const ICON = '/icons/icon-192-2027.png'
const IOS_STEPS = ['Ouvre l’app dans Safari', 'Touche le bouton Partager', 'Choisis « Sur l’écran d’accueil »']
const isAndroid = () => /android/i.test(navigator.userAgent)

export default function InstallPage() {
  const navigate = useNavigate()
  const { installed, canPrompt, iosManual, install, markInstalled } = useInstall()

  return (
    <div className="pt-2">
      <button onClick={() => navigate(-1)} className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Retour">
        <ChevronLeft size={28} />
      </button>
      <img src={ICON} alt="" width={88} height={88} className="mt-6 rounded-[22%] border border-night-600" />
      <h1 className="mt-6 font-display text-[clamp(38px,11.5vw,50px)] leading-[1.02] font-extrabold tracking-[-2px]">Garde Chess IR sous la main</h1>
      {installed ? (
        <p className="mt-4 text-[17px] leading-snug text-muted">C’est fait : Chess IR est sur ton écran d’accueil.</p>
      ) : (
        <>
          <p className="mt-4 text-[17px] leading-snug text-muted">Elle s’ouvre comme une vraie app, et tu ne rates aucun défi.</p>
          {canPrompt && <BigButton onClick={() => void install()}>{isAndroid() ? 'Installer sur Android' : 'Installer l’app'}</BigButton>}
          <section className="mt-10">
            <h2 className="font-display text-[22px] font-bold">Sur iPhone</h2>
            <ol className="mt-4 space-y-3">
              {IOS_STEPS.map((step, i) => (
                <li key={step} className="flex items-center gap-4 text-[17px] font-semibold">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-night-800 font-display text-[17px]">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            {!canPrompt && !iosManual && (
              <p className="mt-6 text-[15px] leading-snug text-muted">Sur Android, ouvre l’app dans Chrome : le bouton « Installer » apparaît ici.</p>
            )}
          </section>
          {iosManual && (
            <button onClick={markInstalled} className="mt-6 min-h-11 text-[15px] text-muted underline underline-offset-4">
              Elle est déjà sur mon écran d’accueil
            </button>
          )}
        </>
      )}
    </div>
  )
}
