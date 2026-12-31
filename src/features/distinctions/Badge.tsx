/** Une distinction gagnée, dans la forme de son édition : bouclier en janvier, hexagone en décembre, rond pour les permanentes. */
import type { Achievement } from '../../lib/types'
import { DECEMBER, JANUARY } from './rules'
import { Medal, Shield } from './Shield'

export function Badge({ achievement, size }: { achievement: Achievement; size: number }) {
  if (achievement.edition === JANUARY) return <Shield achievement={achievement} unlocked size={size} />
  return <Medal achievement={achievement} shape={achievement.edition === DECEMBER ? 'hex' : 'round'} size={size} />
}
