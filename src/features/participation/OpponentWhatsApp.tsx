/** Écrire à son adversaire sur WhatsApp, pendant le match seulement (le serveur décide). */
import { MessageCircle } from 'lucide-react'
import { useOpponentPhone } from '../tonight/useOpponentPhone'
import { whatsappLink } from './phone'

export function OpponentWhatsApp({ matchId, name, className }: { matchId: string; name?: string; className?: string }) {
  const phone = useOpponentPhone(matchId)
  if (!phone) return null
  return (
    <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className={`btn-ghost text-[14px] ${className ?? ''}`}>
      <MessageCircle size={16} /> Écrire à {name ?? 'mon adversaire'} sur WhatsApp
    </a>
  )
}
