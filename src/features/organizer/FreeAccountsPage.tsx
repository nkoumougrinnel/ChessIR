/** Organisateur : les comptes qui ont l'app sans jouer ce mois-ci, à inscrire un par un (maquette ComptesLibres). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { admin } from '../../lib/api'
import { ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { seasonMonth } from '../standings/seasons'
import { OrgaTitle, smallOutline } from './parts'
import { usePlayers } from './usePlayers'

export default function FreeAccountsPage() {
  const { tournament, reload } = useChampionship()
  const { free } = usePlayers()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function enroll(profileId: string) {
    if (!tournament) return
    setBusy(profileId)
    setError(null)
    try {
      await admin.addParticipant(tournament.id, profileId)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/joueurs" />
      <OrgaTitle>{free.length} compte{free.length > 1 ? 's' : ''}</OrgaTitle>
      <p className="mt-3 mb-5 text-[17px] text-muted">
        {free.length > 0 ? `Ils ont l’app, mais ne jouent pas en ${tournament ? seasonMonth(tournament) : 'ce mois-ci'}.` : 'Tous les comptes sont inscrits.'}
      </p>
      <ErrorBox>{error}</ErrorBox>
      <ul className="border-b border-line">
        {free.map((p) => (
          <li key={p.id} className="flex min-h-[64px] items-center gap-3 border-t border-line">
            <Link to={`/organiser/joueurs/${p.id}`} className="min-w-0 flex-1 truncate text-[17px] font-semibold underline-offset-4 hover:underline">
              {p.display_name}
            </Link>
            <button type="button" onClick={() => void enroll(p.id)} disabled={busy !== null} className={smallOutline}>
              {busy === p.id ? <Spinner /> : 'Inscrire'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
