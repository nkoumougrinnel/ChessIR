/** Écrire à son adversaire sur WhatsApp, pendant le match seulement (le serveur décide). */
import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { fetchOpponentPhone } from './api'
import { whatsappLink } from './phone'

export function OpponentWhatsApp({ matchId, name, className }: { matchId: string; name?: string; className?: string }) {
  const [phone, setPhone] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchOpponentPhone(matchId)
      .then((p) => alive && setPhone(p))
      .catch(() => alive && setPhone(null)) // hors ligne ou numéro absent : pas de bouton
    return () => {
      alive = false
    }
  }, [matchId])

  if (!phone) return null
  return (
    <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className={`btn-ghost text-[14px] ${className ?? ''}`}>
      <MessageCircle size={16} /> Écrire à {name ?? 'mon adversaire'} sur WhatsApp
    </a>
  )
}
