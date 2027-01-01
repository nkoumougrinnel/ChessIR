/** /profil/reglages : compte, notifications, installation, déconnexion. */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { PageHeader } from '../../components/ui'
import { PushCard, SoundSetting } from '../../components/PushCard'
import { useMyPhone } from '../participation/useMyPhone'
import { NotifySettings } from './NotifySettings'

function Row({ to, label, value }: { to?: string; label: string; value?: string }) {
  // Sans lien : la ligne informe seulement (le pseudo Chess.com figé pendant la saison).
  if (!to)
    return (
      <div className="flex min-h-[56px] items-center gap-3 border-t border-line text-[17px] font-semibold">
        <span className="flex-1">{label}</span>
        {value && <span className="truncate text-[15px] font-normal text-muted">{value}</span>}
      </div>
    )
  return (
    <Link to={to} className="flex min-h-[56px] items-center gap-3 border-t border-line text-[17px] font-semibold">
      <span className="flex-1">{label}</span>
      {value && <span className="truncate text-[15px] font-normal text-muted">{value}</span>}
      <ChevronRight size={18} className="shrink-0 text-faint" />
    </Link>
  )
}

export default function SettingsPage() {
  const { profile, signOut } = useAuth()
  const phone = useMyPhone()
  const { me, tournament, chesscomProfiles } = useChampionship()
  const cc = profile ? chesscomProfiles.get(profile.id) : undefined
  const ccPhoto = cc?.status === 'verified' && !!cc.avatar_url && (profile?.use_chesscom_avatar ?? true)
  // Même règle que l'écran du pseudo : figé pendant une saison où je suis inscrit.
  const ccLocked = !!me && tournament?.status === 'active' && !!profile?.chesscom_username
  return (
    <>
      <PageHeader title="" back="/profil" />
      <h1 className="mb-5 font-display text-[44px] leading-none font-extrabold tracking-[-2px]">Réglages</h1>
      <Row to="/profil/nom" label="Nom" value={profile?.display_name} />
      <Row to="/profil/photo" label="Photo" value={ccPhoto ? 'Chess.com' : 'Initiale'} />
      {ccLocked ? (
        <Row label="Pseudo Chess.com" value="Fixé en saison" />
      ) : (
        <Row to="/profil/chesscom" label="Pseudo Chess.com" value={profile?.chesscom_username ?? 'À ajouter'} />
      )}
      <Row to="/profil/whatsapp" label="Numéro WhatsApp" value={!phone.loaded ? undefined : phone.value ? 'Ajouté' : 'À ajouter'} />
      <Row to="/nouveau-mot-de-passe" label="Mot de passe" value="Changer" />
      <h2 className="mt-8 mb-2 font-display text-[22px] font-bold">Me prévenir</h2>
      <NotifySettings />
      <PushCard placement="settings" />
      <SoundSetting />
      <div className="mt-6 border-b border-line">
        <Row to="/installer" label="Installer l'app" />
      </div>
      <button onClick={() => void signOut()} className="mt-8 min-h-12 w-full text-[17px] font-semibold text-loss">
        Se déconnecter
      </button>
    </>
  )
}
