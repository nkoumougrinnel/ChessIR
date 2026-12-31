/** Le solde en haut à droite : vers « Mes jetons » dans la boutique, vers la boutique depuis Ce soir. */
import { Link } from 'react-router-dom'
import { TokenIcon } from '../tokens/TokenIcon'

export function CoinCount({ balance, plain = false }: { balance: number | null; plain?: boolean }) {
  if (balance === null) return null
  return (
    <Link to={plain ? '/boutique' : '/jetons'} aria-label={plain ? `${balance} jetons, ouvrir la boutique` : `${balance} jetons, voir mes jetons`} className="inline-flex min-h-11 items-center gap-1.5 text-[17px] font-semibold">
      <TokenIcon size={20} color={plain ? 'currentColor' : undefined} />
      {balance}
    </Link>
  )
}
