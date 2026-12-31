/** L'icône de janvier avec son liseré, en tête des écrans de compte (maquettes Connexion, NouveauMdp, Installer). */
import { cx } from '../../components/ui'

const SRC = '/icons/icon-192-2027.png'

export function AppIcon({ size = 76, className }: { size?: number; className?: string }) {
  return <img src={SRC} alt="" width={size} height={size} className={cx('rounded-[22%] ring-[1.5px] ring-line', className)} />
}
