/** Organisateur : créer la saison du mois, ou corriger son nom et ses points tant qu'elle n'est pas lancée. */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import type { Tournament } from '../../lib/types'
import { PageLoader, cx } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'

const BYE_CHOICES: Array<Tournament['bye_points']> = [3, 1, 0]
const NAME_MAX = 60

export default function SeasonFormPage() {
  const { loading, tournament } = useChampionship()
  if (loading) return <PageLoader />
  // Une saison en préparation se corrige ; sinon (aucune, ou la dernière est finie) on en crée une.
  return <SeasonForm draft={tournament?.status === 'draft' ? tournament : null} />
}

function SeasonForm({ draft }: { draft: Tournament | null }) {
  const { reload } = useChampionship()
  const [name, setName] = useState(draft?.name ?? '')
  const [bye, setBye] = useState<Tournament['bye_points']>(draft?.bye_points ?? 3)
  const unchanged = !!draft && name.trim() === draft.name && bye === draft.bye_points
  return (
    <EditLayout
      title={draft ? 'Modifier la saison' : 'Nouvelle saison'}
      back="/organiser/saison"
      hint={draft ? 'Modifiable jusqu’au lancement.' : 'Elle reste en préparation : tu publies les Ombres et ouvres les inscriptions, puis tu la lances.'}
      disabled={name.trim().length < 3 || unchanged}
      onSave={async () => {
        if (draft) await admin.updateTournament(draft.id, name.trim(), bye)
        else await admin.createTournament(name.trim(), bye)
        await reload()
      }}
    >
      <Field label="Nom de la saison" placeholder="La Nuit des Ombres" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
      <p className="label mt-5">Sans adversaire</p>
      <div className="mt-2 grid grid-cols-3 gap-3" role="radiogroup" aria-label="Points sans adversaire">
        {BYE_CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={bye === n}
            onClick={() => setBye(n)}
            className={cx('min-h-[52px] rounded-[14px] text-[17px] font-semibold', bye === n ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400')}
          >
            {n} point{n > 1 ? 's' : ''}
          </button>
        ))}
      </div>
    </EditLayout>
  )
}
