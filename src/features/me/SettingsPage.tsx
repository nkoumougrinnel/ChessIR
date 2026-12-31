/** /profil/reglages : compte, notifications, installation, déconnexion. */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { PageHeader } from '../../components/ui'
import { PushCard, SoundSetting } from '../../components/PushCard'
import { useMyPhone } from '../participation/useMyPhone'

function Row({ to, label, value }: { to: string; label: string; value?: string }) {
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
  return (
    <>
      <PageHeader title="" back="/profil" />
      <h1 className="mb-5 font-display text-[44px] leading-none font-extrabold tracking-[-2px]">Réglages</h1>
      <Row to="/profil/nom" label="Nom" value={profile?.display_name} />
      <Row to="/profil/photo" label="Photo" />
      <Row to="/profil/chesscom" label="Pseudo Chess.com" value={profile?.chesscom_username ?? 'À ajouter'} />
      <Row to="/profil/whatsapp" label="Numéro WhatsApp" value={!phone.loaded ? undefined : phone.value ? 'Ajouté' : 'À ajouter'} />
      <Row to="/nouveau-mot-de-passe" label="Mot de passe" value="Changer" />
      <h2 className="mt-8 mb-2 font-display text-[22px] font-bold">Me prévenir</h2>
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
