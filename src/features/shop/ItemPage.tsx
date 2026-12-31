/** Un article : le voir, le prendre pour le mois (maquettes Article, ArticlePhrase, ArticleCadre, ArticleVictoire, ArticleJoker). */
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ErrorBox, PageLoader, cx } from '../../components/ui'
import { friendlyError } from '../../lib/supabase'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { eveningClock } from '../tonight/clock'
import { BigButton } from '../participation/ui'
import { TokenIcon } from '../tokens/TokenIcon'
import { tokensWord } from '../tokens/rules'
import { JokerArt, PhraseArt, PosterArt, SunArt, VictoryArt } from './Art'
import { buyItem } from './api'
import { CoinCount } from './CoinCount'
import { ITEMS, PHRASE_MAX, POSTER_VARIANTS, buyState, isItemKey, type PosterVariant } from './items'
import { forgetCosmetics } from './useCosmetics'
import { useShop } from './useShop'

export default function ItemPage() {
  const { item: key } = useParams()
  const { profile } = useAuth()
  const { balance, owned, error, reload } = useShop()
  const { matches, roundById, me, features } = useChampionship()
  const today = eveningClock(new Date()).date
  const nextMatch = matches
    .filter((m) => m.status === 'scheduled' && me != null && (m.white_id === me.id || m.black_id === me.id) && (roundById.get(m.round_id)?.play_date ?? '') >= today)
    .sort((a, b) => (roundById.get(a.round_id)?.play_date ?? '').localeCompare(roundById.get(b.round_id)?.play_date ?? ''))[0]
  const [variant, setVariant] = useState<PosterVariant>('orage')
  const [phrase, setPhrase] = useState('')
  const [busy, setBusy] = useState(false)
  const [buyError, setBuyError] = useState<string | null>(null)
  if (!isItemKey(key) || (key === 'joker' && !features.joker)) return <Navigate to="/boutique" replace />
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (balance === null) return <PageLoader />
  const item = ITEMS[key]
  const mine = owned(key)
  const state = buyState(item.price, balance, mine != null)
  const shownPhrase = mine?.variant ?? (phrase.trim() || 'Révise tes ouvertures')
  const shownVariant = (mine?.variant as PosterVariant | null) ?? variant

  async function buy() {
    setBusy(true)
    setBuyError(null)
    try {
      await buyItem(item.key, key === 'phrase' ? phrase : key === 'poster' ? variant : undefined)
      forgetCosmetics()
      await reload()
    } catch (e) {
      setBuyError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-col pb-6">
      <div className="-mx-4 -mt-4 bg-night-800 px-4 pt-4 pb-6">
        <div className="flex items-center justify-between">
          <Link to="/boutique" aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
          <CoinCount balance={balance} />
        </div>
        <div className="mt-2 grid h-[220px] place-items-center">
          {key === 'poster' && <PosterArt variant={shownVariant} me={profile?.display_name ?? 'Toi'} opponent="Adversaire" width={150} />}
          {key === 'phrase' && <div className="px-4"><PhraseArt text={shownPhrase} big /></div>}
          {key === 'frame' && <SunArt size={170} />}
          {key === 'victory' && <div className="h-full w-full"><VictoryArt big /></div>}
          {key === 'joker' && <JokerArt size={170} />}
        </div>
      </div>
      {key === 'poster' && !mine && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {POSTER_VARIANTS.map((v) => (
            <button key={v.value} onClick={() => setVariant(v.value)} aria-pressed={variant === v.value}
              className={cx('min-h-11 rounded-full text-[16px] font-semibold', variant === v.value ? 'bg-ink text-night-950' : 'border-2 border-night-400')}>
              {v.label}
            </button>
          ))}
        </div>
      )}
      <h1 className="mt-5 font-display text-[34px] leading-none font-extrabold tracking-[-1px]">{item.title}</h1>
      <p className="mt-3 text-[17px] leading-snug text-muted">{item.description}</p>
      {key === 'phrase' && !mine && (
        <>
          <label htmlFor="phrase" className="label mt-4">Ta phrase, {PHRASE_MAX} lettres maximum</label>
          <input id="phrase" className="input" maxLength={PHRASE_MAX} value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Révise tes ouvertures" />
          <p className="mt-2 text-[15px] text-muted">L’organisateur peut retirer une phrase blessante.</p>
        </>
      )}
      {mine?.removed_at && <p className="mt-3 text-[16px] text-gold-400">L’organisateur a retiré ta phrase.</p>}
      <div className="mt-auto pt-6">
        {buyError && <ErrorBox>{buyError}</ErrorBox>}
        {state.kind === 'owned' ? (
          <>
            <p className="text-center text-[18px] font-semibold">C’est à toi. Il te reste {balance} {tokensWord(balance)}.</p>
            {key === 'poster' && nextMatch && (
              <Link to={`/partager/match/${nextMatch.id}`} className="btn-gold mt-4 h-[58px] w-full rounded-[14px] font-display text-[20px]">Voir ma prochaine affiche</Link>
            )}
            <div className="mt-2 flex justify-center">
              <Link to="/boutique" className="inline-flex min-h-11 items-center text-[17px] underline underline-offset-4">Revenir à la boutique</Link>
            </div>
          </>
        ) : state.kind === 'short' ? (
          <>
            <button disabled className="mt-6 min-h-[58px] w-full rounded-[14px] bg-night-600 font-display text-[20px] font-bold">
              Il te manque {state.missing} {tokensWord(state.missing)}
            </button>
            <div className="mt-2 flex justify-center">
              <Link to="/jetons" className="inline-flex min-h-11 items-center text-[16px] text-muted underline underline-offset-4">Voir comment en gagner</Link>
            </div>
          </>
        ) : (
          <>
            <BigButton onClick={() => void buy()} disabled={busy || (key === 'phrase' && phrase.trim() === '')}>
              <span className="inline-flex items-center gap-2">{busy ? 'Un instant…' : <>Prendre pour <TokenIcon size={22} className="[&_*]:stroke-night-950 [&_path]:fill-night-950" /> {item.price}</>}</span>
            </BigButton>
            <p className="mt-3 text-center text-[15px] text-muted">Il te restera {state.left} {tokensWord(state.left)}.</p>
          </>
        )}
      </div>
    </div>
  )
}
