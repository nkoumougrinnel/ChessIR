/**
 * Petits souvenirs gardés sur le téléphone du joueur (localStorage).
 * Rien de décisif ici : le serveur reste la référence, ce ne sont que des écrans déjà vus.
 */
const KEY = {
  news: 'chessir.season.news-seen',
  welcome: (tournamentId: string) => `chessir.season.welcome-seen.${tournamentId}`,
  phone: 'chessir.season.signup-phone',
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null // navigation privée stricte : on fait sans
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* rien à faire : l'écran reviendra simplement */
  }
}

export const seenNews = () => read(KEY.news) === '1'
export const markNewsSeen = () => write(KEY.news, '1')

export const seenWelcome = (tournamentId: string) => read(KEY.welcome(tournamentId)) === '1'
export const markWelcomeSeen = (tournamentId: string) => write(KEY.welcome(tournamentId), '1')

/**
 * Numéro saisi à la création du compte, gardé le temps de pouvoir l'enregistrer
 * (si l'e-mail doit d'abord être confirmé, il n'y a pas encore de session).
 */
export const signupPhone = () => read(KEY.phone)
export const rememberSignupPhone = (phone: string | null) => write(KEY.phone, phone)
