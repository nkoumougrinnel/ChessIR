/** Organisateur : nommer le Roi et les 12 Ombres, puis publier (Organiser → Saison → Les Ombres). */
import { useEffect, useMemo, useState } from 'react'
import { Wand2 } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageLoader, Spinner, cx, useToast } from '../../components/ui'
import { proposeShadows, publishShadows } from './api'
import { ShadowMask } from './ShadowMask'
import { useShadows } from './useShadows'
import { ALL_PLACES, duplicatePlaces, maskFor, placeLabel } from './rules'

const EMPTY: Array<string | null> = ALL_PLACES.map(() => null)

export default function AdminShadows() {
  const { tournament, profiles, participants } = useChampionship()
  const { rows, loading, reload } = useShadows()
  const { toast, toastNode } = useToast()
  const [slots, setSlots] = useState<Array<string | null>>(EMPTY)
  const [busy, setBusy] = useState<'propose' | 'publish' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setSlots(ALL_PLACES.map((p) => rows.find((r) => r.place === p)?.profile_id ?? null)), [rows])

  const statusOf = useMemo(() => new Map(participants.map((p) => [p.profile_id, p.status])), [participants])
  const players = [...profiles.values()].filter((p) => p.is_active).sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'))
  const dup = duplicatePlaces(slots)

  if (loading) return <PageLoader />
  if (!tournament || tournament.status === 'finished')
    return <p className="text-[17px] text-muted">Crée d’abord la saison du mois pour nommer ses Ombres.</p>

  async function run(kind: 'propose' | 'publish') {
    setBusy(kind)
    setError(null)
    try {
      if (kind === 'propose') {
        const proposal = await proposeShadows(tournament!.id)
        if (proposal.length === 0) throw new Error('Aucun championnat terminé pour faire une proposition.')
        setSlots(ALL_PLACES.map((p) => proposal.find((r) => r.place === p)?.profile_id ?? null))
      } else {
        await publishShadows(tournament!.id, slots)
        await reload()
        toast('Ombres publiées : les joueurs les voient.')
      }
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-[16px] leading-snug text-muted">
        La 1re place du classement final du mois dernier devient le Roi, les 12 suivantes les Ombres. Un absent cède sa place au
        suivant inscrit. Tu gardes le dernier mot : corrige si besoin, puis publie. Le Roi ne joue ni le classement ni le tirage.
      </p>
      <button className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border-2 border-night-400 text-[17px] font-semibold disabled:opacity-50" disabled={busy !== null} onClick={() => run('propose')}>
        {busy === 'propose' ? <Spinner /> : <Wand2 size={18} />} Proposer depuis le mois dernier
      </button>
      <ul className="divide-y divide-line border-y border-line">
        {ALL_PLACES.map((place) => {
          const id = slots[place]
          const status = id ? statusOf.get(id) : undefined
          return (
            <li key={place} className="flex items-center gap-3 py-3">
              <ShadowMask place={place} size={32} />
              <div className="w-24 shrink-0">
                <p className="text-[16px] font-semibold">{placeLabel(place)}</p>
                <p className="truncate text-[13px] text-muted">{maskFor(place).name}</p>
              </div>
              <div className="min-w-0 flex-1">
                <select
                  aria-label={`Joueur pour la place ${placeLabel(place)}`}
                  className={cx('input py-2', dup.includes(place) && 'border-loss')}
                  value={id ?? ''}
                  onChange={(e) => setSlots((s) => s.map((v, i) => (i === place ? e.target.value || null : v)))}
                >
                  <option value="">— Place libre —</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name}
                      {statusOf.has(p.id) ? (statusOf.get(p.id) === 'pending' ? ' (en attente)' : '') : ' (pas inscrit)'}
                    </option>
                  ))}
                </select>
                {dup.includes(place) && <p className="mt-1 text-[14px] text-loss">Ce joueur occupe déjà une autre place.</p>}
                {place > 0 && status === undefined && id && <p className="mt-1 text-[14px] text-warn">Pas inscrit à la saison.</p>}
              </div>
            </li>
          )
        })}
      </ul>
      <ErrorBox>{error}</ErrorBox>
      <button className="btn-gold h-[58px] w-full rounded-[14px] font-display text-[20px]" disabled={busy !== null || dup.length > 0} onClick={() => run('publish')}>
        {busy === 'publish' ? <Spinner className="text-night-950" /> : 'Publier'}
      </button>
      {toastNode}
    </div>
  )
}
