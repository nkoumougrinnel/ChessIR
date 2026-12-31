/** Vérifie qu'un pseudo existe sur Chess.com (API publique, ouverte aux navigateurs). */
export const CHESSCOM_USERNAME = /^[A-Za-z0-9_-]{3,25}$/

/** true : il existe · false : introuvable · null : impossible de savoir (réseau), on laisse passer. */
export async function chesscomExists(username: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username.trim().toLowerCase())}`)
    if (res.ok) return true
    if (res.status === 404 || res.status === 410) return false
    return null
  } catch {
    return null
  }
}
