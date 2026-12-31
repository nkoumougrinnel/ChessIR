/** Une photo de joueur, entourée de son cadre s'il l'a pris ce mois-ci. */
import { Avatar } from '../../components/ui'
import type { AvatarColor } from '../../lib/types'
import { SunFrame } from './Art'
import { useCosmetics } from './useCosmetics'

export function FramedAvatar({ profileId, name, color, size, ring, src }: { profileId?: string; name: string; color?: AvatarColor; size: number; ring?: boolean; src?: string }) {
  const { hasFrame } = useCosmetics()
  const photo = <Avatar name={name} color={color} size={size} ring={ring && !hasFrame(profileId)} src={src} />
  return hasFrame(profileId) ? <SunFrame size={size}>{photo}</SunFrame> : photo
}
