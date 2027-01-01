/**
 * Sur la fiche d'un joueur, pour le super admin seulement : nommer ou retirer
 * un admin, supprimer un compte en double. Le serveur revérifie tout.
 */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import type { Profile } from '../../lib/types'
import { ErrorBox, Spinner } from '../../components/ui'
import { OutlineLink } from '../tonight/parts'
import { deleteAccount, setAdmin } from './api'

export function SuperAdminActions({ target }: { target: Profile }) {
  const { profile: me } = useAuth()
  const { reload } = useChampionship()
  const navigate = useNavigate()
  const [busy, setBusy] = useState<'role' | 'delete' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!me?.is_super_admin || target.id === me.id || target.is_super_admin) return null
  const isAdmin = target.role === 'admin'

  async function run(kind: 'role' | 'delete', action: () => Promise<void>) {
    setBusy(kind)
    setError(null)
    try {
      await action()
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  const remove = () =>
    run('delete', async () => {
      await deleteAccount(target.id)
      navigate('/organiser/joueurs', { replace: true })
    })

  return (
    <section className="mt-8 border-t border-line pt-5">
      <h2 className="font-display text-[20px] font-bold">Super admin</h2>
      <ErrorBox>{error}</ErrorBox>
      <OutlineLink onClick={() => void run('role', () => setAdmin(target.id, !isAdmin))}>
        {busy === 'role' ? <Spinner /> : isAdmin ? 'Retirer admin' : 'Nommer admin'}
      </OutlineLink>
      <p className="mt-3 text-[16px] leading-snug text-muted">
        {isAdmin ? 'Il garde son compte, mais n’a plus accès à Organiser.' : 'Il aura accès à tout Organiser : tirages, arbitrage, cotisations.'}
      </p>
      {!confirming ? (
        <OutlineLink onClick={() => setConfirming(true)}>Supprimer le compte</OutlineLink>
      ) : (
        <button
          type="button"
          onClick={() => void remove()}
          disabled={busy !== null}
          className="mt-3 flex h-[52px] w-full items-center justify-center rounded-[14px] border-2 border-loss text-[17px] font-semibold text-loss disabled:opacity-50"
        >
          {busy === 'delete' ? <Spinner /> : 'Oui, supprimer définitivement'}
        </button>
      )}
      <p className="mt-3 text-[16px] leading-snug text-muted">
        Pour les doublons : seulement un compte qui n’a jamais joué de saison. Impossible à annuler.
      </p>
    </section>
  )
}

/** Sur la page Joueurs, pour le super admin : les admins, pour ouvrir leur fiche. */
export function AdminList() {
  const { profile: me } = useAuth()
  const { profiles } = useChampionship()
  if (!me?.is_super_admin) return null
  const admins = [...profiles.values()].filter((p) => p.role === 'admin' && p.id !== me.id).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'))
  return (
    <section className="mt-8">
      <h2 className="font-display text-[20px] font-bold">Admins</h2>
      {admins.length === 0 && <p className="mt-2 text-[16px] text-muted">Personne d’autre que toi. Nomme un admin depuis la fiche d’un joueur.</p>}
      <ul className="mt-2 border-b border-line">
        {admins.map((p) => (
          <li key={p.id}>
            <Link to={`/organiser/joueurs/${p.id}`} className="flex min-h-[56px] items-center gap-4 border-t border-line">
              <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{p.display_name}</span>
              <ChevronRight size={18} className="shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
