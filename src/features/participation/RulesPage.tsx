/** Les règles de la saison, accessibles depuis les écrans d'inscription et le profil. */
import { PageHeader } from '../../components/ui'
import { RULES } from './rules'

export default function RulesPage() {
  return (
    <>
      <PageHeader title="Les règles" back />
      <dl className="pb-4">
        {RULES.map((r) => (
          <div key={r.title} className="border-t border-night-600 py-4 first:border-t-0">
            <dt className="font-display text-[17px] font-bold">{r.title}</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-muted">{r.text}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
