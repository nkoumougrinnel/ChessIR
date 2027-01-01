/** La boutique : cinq articles payés en jetons (maquette Boutique). */
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ErrorBox, PageLoader } from '../../components/ui'
import { useAuth } from '../../state/auth'
import { TokenIcon } from '../tokens/TokenIcon'
import { JokerArt, PhraseArt, PosterArt, SunArt, VictoryArt } from './Art'
import { CoinCount } from './CoinCount'
import { ITEMS, SMALL_ITEMS, type ItemKey } from './items'
import { useShop } from './useShop'
import { useChampionship } from '../../state/championship'

function Price({ value, owned }: { value: number; owned: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-gold-400">
      {owned ? 'À toi ce mois-ci' : <><TokenIcon size={15} /> {value} jetons</>}
    </span>
  )
}

function SmallArt({ item }: { item: ItemKey }) {
  if (item === 'phrase') return <div className="grid h-full place-items-center px-1"><PhraseArt text="Révise tes ouvertures" /></div>
  if (item === 'frame') return <div className="grid h-full place-items-center"><SunArt size={74} /></div>
  if (item === 'victory') return <VictoryArt />
  return <div className="grid h-full place-items-center"><JokerArt size={84} /></div>
}

export default function ShopPage() {
  const { profile } = useAuth()
  const { balance, owned, error } = useShop()
  const { features } = useChampionship()
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (balance === null) return <PageLoader />
  const poster = ITEMS.poster

  return (
    <div className="pb-6">
      <div className="mt-2 flex items-center gap-2">
        <Link to="/profil" aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={28} /></Link>
        <h1 className="flex-1 font-display text-[32px] leading-none font-extrabold tracking-[-1px]">Boutique</h1>
        <CoinCount balance={balance} />
      </div>
      <Link to="/boutique/poster" className="mt-4 flex items-center gap-4 rounded-[16px] bg-night-800 p-3">
        <PosterArt variant="orage" me={profile?.display_name ?? 'Toi'} opponent="Adversaire" width={96} />
        <span className="min-w-0">
          <span className="block font-display text-[22px] leading-tight font-bold">{poster.title}</span>
          <span className="mt-1 block text-[15px] leading-snug text-muted">{poster.short}</span>
          <span className="mt-1 block"><Price value={poster.price} owned={owned('poster') != null} /></span>
        </span>
      </Link>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {SMALL_ITEMS.filter((key) => key !== 'joker' || features.joker).map((key) => (
          <Link key={key} to={`/boutique/${key}`} className="overflow-hidden rounded-[16px] bg-night-800">
            <div className="h-[84px]"><SmallArt item={key} /></div>
            <div className="px-3 pt-1 pb-3">
              <p className="text-[16px] font-semibold">{ITEMS[key].title}</p>
              <Price value={ITEMS[key].price} owned={owned(key) != null} />
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center text-[15px] text-muted">Rien ici n’aide à gagner un match.</p>
      <div className="flex justify-center">
        <Link to="/jetons" className="inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">Comment gagner des jetons ?</Link>
      </div>
    </div>
  )
}
