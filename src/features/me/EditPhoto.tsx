/** Réglages, Photo : la photo Chess.com, ou une couleur avec l'initiale (même gabarit que ModifierProfil). */
import { useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { updateMyProfile } from '../../lib/api'
import { AVATAR_COLORS, Avatar, PageLoader, cx } from '../../components/ui'
import type { AvatarColor } from '../../lib/types'
import { EditLayout } from './EditField'

export function EditPhotoPage() {
  const { profile, refreshProfile } = useAuth()
  const { reload, chesscomProfiles } = useChampionship()
  const cc = profile ? chesscomProfiles.get(profile.id) : undefined
  const ccPhoto = cc?.status === 'verified' ? (cc.avatar_url ?? undefined) : undefined
  const [color, setColor] = useState<AvatarColor>(profile?.avatar_color ?? 'violet')
  const [useCc, setUseCc] = useState(profile?.use_chesscom_avatar ?? true)
  if (!profile) return <PageLoader />
  const shown = useCc ? ccPhoto : undefined

  const choice = (selected: boolean, onClick: () => void, label: string, child: React.ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onClick}
      className={cx('grid size-14 place-items-center rounded-full', selected ? 'ring-[3px] ring-gold-400' : 'opacity-70')}
    >
      {child}
    </button>
  )

  return (
    <EditLayout
      title="Ta photo"
      hint={ccPhoto ? 'Ta photo Chess.com suit tes changements sur Chess.com.' : 'Ajoute ton pseudo Chess.com pour reprendre ta photo.'}
      onSave={async () => {
        await updateMyProfile(profile.id, { avatar_color: color, use_chesscom_avatar: useCc })
        await Promise.all([refreshProfile(), reload()])
      }}
    >
      <div className="flex justify-center">
        <Avatar name={profile.display_name} color={color} size={120} ring src={shown} />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3" role="radiogroup" aria-label="Photo">
        {ccPhoto && choice(useCc, () => setUseCc(true), 'Photo Chess.com', <Avatar name={profile.display_name} size={48} src={ccPhoto} />)}
        {AVATAR_COLORS.map((c) =>
          choice(!shown && color === c, () => (setUseCc(false), setColor(c)), c, <Avatar name={profile.display_name} color={c} size={48} />),
        )}
      </div>
    </EditLayout>
  )
}
