/** Le solde en haut à droite de la boutique : un jeton et le nombre, vers « Mes jetons ». */
import { Link } from 'react-router-dom'
import { TokenIcon } from '../tokens/TokenIcon'

export function CoinCount({ balance }: { balance: number | null }) {
  if (balance === null) return null
  return (
    <Link to="/jetons" aria-label={`${balance} jetons, voir mes jetons`} className="inline-flex min-h-11 items-center gap-1.5 text-[17px] font-semibold">
      <TokenIcon size={20} />
      {balance}
    </Link>
  )
}
