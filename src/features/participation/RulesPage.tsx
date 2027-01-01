/** Les règles de la saison, accessibles depuis les écrans d'inscription et le profil. */
import { PageHeader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { seasonRules } from './rules'

export default function RulesPage() {
  const { matchHours } = useChampionship()
  return (
    <>
      <PageHeader title="" back />
      <h1 className="font-display text-[clamp(40px,12vw,48px)] leading-none font-extrabold tracking-[-2px]">Les règles</h1>
      <dl className="mt-5 pb-4">
        {seasonRules(matchHours).map((r) => (
          <div key={r.title} className="border-t border-line py-3">
            <dt className="font-display text-[17px] font-bold">{r.title}</dt>
            <dd className="mt-1 text-[15px] leading-snug text-muted">{r.text}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
