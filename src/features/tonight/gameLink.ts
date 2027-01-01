/** Le lien d'une partie Chess.com, même règle que le serveur (is_chesscom_game_url). */
const GAME_URL = /^https:\/\/(www\.)?chess\.com\/([a-z]+\/)*game\/([a-z]+\/)*[0-9]+([/?#].*)?$/i
const MAX_LENGTH = 300

/** Vide : facultatif, donc valable. */
export const isGameLink = (url: string) => {
  const u = url.trim()
  return u === '' || (u.length <= MAX_LENGTH && GAME_URL.test(u))
}
