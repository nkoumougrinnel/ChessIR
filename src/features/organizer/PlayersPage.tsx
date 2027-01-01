/** Organisateur : les inscrits, une recherche, et les comptes pas encore inscrits (maquette Joueurs). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { admin } from '../../lib/api'
import type { Participant } from '../../lib/types'
import { ErrorBox, PageHeader, Spinner } from '../../components/ui'
import { FramedAvatar } from '../shop/FramedAvatar'
import { OutlineLink } from '../tonight/parts'
import { matchesSearch, shadowTitle } from './players'
import { OrgaTitle } from './parts'
import { usePlayers } from './usePlayers'
import { seasonMonth } from '../standings/seasons'
import { AdminList } from './SuperAdminActions'

const AVATAR = 36

function PlayerRow({ p, title }: { p: Participant; title: string }) {
  const { profiles, avatarOf } = useChampionship()
  const profile = profiles.get(p.profile_id)
  if (!profile) return null
  return (
    <li>
      <Link to={`/organiser/joueurs/${profile.id}`} className="flex min-h-[56px] items-center gap-4 border-t border-line">
        <FramedAvatar profileId={profile.id} name={profile.display_name} color={profile.avatar_color} size={AVATAR} src={avatarOf(profile.id)} />
        <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{profile.display_name}</span>
        <span className="shrink-0 text-[15px] text-muted">{title}</span>
        <ChevronRight size={18} className="shrink-0 text-faint" />
      </Link>
    </li>
  )
}

/** Les comptes qui ont l'app sans être inscrits : les voir, ou tous les inscrire. */
function FreeAccounts({ count, month, onEnrollAll, busy }: { count: number; month: string; onEnrollAll: () => void; busy: boolean }) {
  return (
    <>
      <div className="h-44" aria-hidden />
      <section className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg bg-night-800 px-5 py-4">
        <h2 className="text-[20px] font-bold">{count} compte{count > 1 ? 's' : ''} pas encore inscrit{count > 1 ? 's' : ''}</h2>
        <p className="text-[15px] text-muted">Ils ont l’app, mais ne jouent pas en {month}.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 [&>a]:mt-0">
          <OutlineLink to="/organiser/joueurs/libres">Voir la liste</OutlineLink>
          <button type="button" onClick={onEnrollAll} disabled={busy} className="btn-gold h-[52px] rounded-[14px] text-[17px]">
            {busy ? <Spinner className="text-night-950" /> : 'Tout inscrire'}
          </button>
        </div>
      </section>
    </>
  )
}

export default function PlayersPage() {
  const { tournament, profiles, reload } = useChampionship()
  const { enrolled, suspended, free, placeOf } = usePlayers()
  const [query, setQuery] = useState('')
  const [showSuspended, setShowSuspended] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const shown = (list: Participant[]) => list.filter((p) => matchesSearch(profiles.get(p.profile_id)?.display_name ?? '', query))

  async function enrollAll() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      for (const p of free) await admin.addParticipant(tournament.id, p.id)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <OrgaTitle>{enrolled.length} joueur{enrolled.length > 1 ? 's' : ''}</OrgaTitle>
      <input
        type="search"
        aria-label="Chercher un joueur"
        placeholder="Chercher un joueur"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="input mt-6 mb-4"
      />
      <ErrorBox>{error}</ErrorBox>
      <ul className="border-b border-line">
        {shown(enrolled).map((p) => (
          <PlayerRow key={p.id} p={p} title={shadowTitle(placeOf(p.profile_id))} />
        ))}
        {showSuspended && shown(suspended).map((p) => <PlayerRow key={p.id} p={p} title="Suspendu" />)}
      </ul>
      {suspended.length > 0 && !showSuspended && (
        <button type="button" onClick={() => setShowSuspended(true)} className="flex min-h-[56px] w-full items-center justify-between border-b border-line text-[17px]">
          <span className="text-muted">{suspended.length} joueur{suspended.length > 1 ? 's' : ''} suspendu{suspended.length > 1 ? 's' : ''}</span>
          <span className="font-semibold underline underline-offset-4">Voir</span>
        </button>
      )}
      <AdminList />
      {free.length > 0 && <FreeAccounts count={free.length} month={tournament ? seasonMonth(tournament) : ''} onEnrollAll={() => void enrollAll()} busy={busy} />}
    </div>
  )
}
