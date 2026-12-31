import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Download, X } from 'lucide-react'
import { useInstall } from '../lib/pwa'

const DISMISS_KEY = 'chessir-install-dismissed'

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Proposition d'installation : mène à /installer.
 * `dismissible` : sur l'accueil, le joueur peut la masquer (mémorisé sur cet appareil).
 */
export function InstallCard({ dismissible = false }: { dismissible?: boolean }) {
  const { installed, canPrompt, iosManual } = useInstall()
  const [dismissed, setDismissed] = useState(() => dismissible && readDismissed())

  if (installed || dismissed || (!canPrompt && !iosManual)) return null

  function dismiss() {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* stockage indisponible : masqué pour cette session seulement */
    }
  }

  return (
    <div className="card relative flex items-center animate-rise">
      <Link to="/installer" className="flex min-h-[64px] flex-1 items-center gap-3 px-4 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-night-700 text-ink">
          <Download size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Installer Chess IR</span>
          <span className="block text-[13px] text-muted">Elle s’ouvre comme une vraie app.</span>
        </span>
        {!dismissible && <ChevronRight size={18} className="shrink-0 text-faint" />}
      </Link>
      {dismissible && (
        <button onClick={dismiss} className="grid size-11 shrink-0 place-items-center rounded-full text-faint hover:bg-white/5" aria-label="Masquer">
          <X size={16} />
        </button>
      )}
    </div>
  )
}
