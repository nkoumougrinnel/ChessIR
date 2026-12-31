/** Organisateur : les phrases de défi du mois, et retirer une phrase blessante (sans remboursement). */
import { useEffect, useState } from 'react'
import { MessageSquareQuote } from 'lucide-react'
import { EmptyState, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { fetchMonthPhrases, removePhrase, type MonthPhrase } from '../shop/api'
import { forgetCosmetics } from '../shop/useCosmetics'

export default function PhrasesPage() {
  const { profiles } = useChampionship()
  const [list, setList] = useState<MonthPhrase[] | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => fetchMonthPhrases().then(setList, (e: Error) => setError(friendlyError(e.message)))
  useEffect(() => {
    void load()
  }, [])

  async function remove(id: string) {
    if (confirm !== id) return setConfirm(id)
    setError(null)
    try {
      await removePhrase(id)
      forgetCosmetics()
      setConfirm(null)
      await load()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/fonctions" />
      <h1 className="font-display text-[clamp(36px,12vw,48px)] leading-none font-extrabold tracking-[-2px]">Phrases de défi</h1>
      <p className="mt-3 text-[16px] leading-snug text-muted">Une phrase retirée n’est plus montrée, et n’est pas remboursée. Le joueur est prévenu.</p>
      {error && <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>}
      {list === null ? (
        !error && <PageLoader />
      ) : list.length === 0 ? (
        <div className="mt-10"><EmptyState icon={MessageSquareQuote} title="Aucune phrase ce mois-ci">Les phrases achetées en boutique apparaîtront ici.</EmptyState></div>
      ) : (
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {list.map((p) => (
            <li key={p.id} className="flex min-h-[64px] items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px]">« {p.variant} »</span>
                <span className="text-[15px] text-muted">{profiles.get(p.profile_id)?.display_name ?? 'Joueur'}</span>
              </span>
              {p.removed_at ? (
                <span className="shrink-0 text-[15px] text-muted">Retirée</span>
              ) : (
                <button onClick={() => void remove(p.id)} className="min-h-11 shrink-0 rounded-[12px] border-2 border-night-400 px-3 text-[16px] font-semibold">
                  {confirm === p.id ? 'Oui, retirer' : 'Retirer'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
