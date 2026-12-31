/**
 * Numéro WhatsApp : même règle que la fonction SQL normalize_phone (le serveur
 * a le dernier mot ; ici, on prévient le joueur avant d'envoyer).
 * Format enregistré : international, « + » puis 8 à 15 chiffres.
 */
export function normalizePhone(raw: string): string | null {
  let v = raw.replace(/[\s.\-()/]/g, '')
  if (v.startsWith('00')) v = '+' + v.slice(2)
  if (/^6\d{8}$/.test(v)) return '+237' + v
  if (/^2376\d{8}$/.test(v)) return '+' + v
  // Un numéro camerounais doit être un mobile complet (9 chiffres commençant par 6).
  if (v.startsWith('+237')) return /^\+2376\d{8}$/.test(v) ? v : null
  return /^\+[1-9]\d{7,14}$/.test(v) ? v : null
}

/** « +237677123456 » → « 6 77 12 34 56 » ; un numéro étranger reste tel quel. */
export function formatPhone(phone: string): string {
  const m = phone.match(/^\+237(6)(\d{2})(\d{2})(\d{2})(\d{2})$/)
  return m ? m.slice(1).join(' ') : phone
}

/** Lien qui ouvre la discussion WhatsApp avec ce numéro. */
export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/^\+/, '')}`
