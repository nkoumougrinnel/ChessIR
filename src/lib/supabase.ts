import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

/**
 * Lien « mot de passe oublié » : lu AVANT la création du client, qui nettoie l'adresse.
 * - recovery : on arrive d'un e-mail de réinitialisation valide (#…&type=recovery).
 * - linkError : lien expiré ou déjà utilisé (#error=…&error_code=otp_expired).
 */
function readAuthHash() {
  if (typeof window === 'undefined') return { recovery: false, linkError: null as string | null }
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  return {
    recovery: params.get('type') === 'recovery',
    linkError: params.get('error_code') ?? params.get('error'),
  }
}
export const authLink = readAuthHash()

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true },
})

/** Lève une erreur lisible si Supabase répond en erreur. */
export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(friendlyError(res.error.message))
  return res.data as T
}

export function friendlyError(message: string): string {
  if (/Invalid login credentials/i.test(message)) return 'E-mail ou mot de passe incorrect.'
  if (/User already registered/i.test(message)) return 'Un compte existe déjà avec cet e-mail.'
  if (/Password should be at least/i.test(message)) return 'Le mot de passe doit contenir au moins 6 caractères.'
  if (/chesscom_username_check/.test(message)) return 'Pseudo Chess.com invalide (3 à 25 caractères : lettres, chiffres, - ou _).'
  if (/display_name_check/.test(message)) return 'Le nom doit contenir entre 2 et 40 caractères.'
  if (/declared_elo_check/.test(message)) return 'Elo invalide (entre 0 et 3500).'
  if (/Failed to fetch/i.test(message)) return 'Connexion impossible. Vérifiez votre réseau.'
  if (/email rate limit/i.test(message))
    return "Le service d'envoi d'e-mails est momentanément saturé. Réessayez plus tard ou prévenez l'administrateur."
  if (/only request this after|rate limit/i.test(message)) return 'Trop de tentatives rapprochées : patientez une minute puis réessayez.'
  if (/should be different from the old/i.test(message)) return "Choisissez un mot de passe différent de l'ancien."
  if (/Auth session missing|session.*expired/i.test(message))
    return 'Lien expiré ou déjà utilisé : demandez un nouveau lien de réinitialisation.'
  if (/Email not confirmed/i.test(message)) return "Adresse e-mail pas encore confirmée : ouvrez l'e-mail de confirmation."
  // Erreurs techniques de la base : on les traduit en phrases compréhensibles.
  if (/weeks_tournament_id_start_date_key/.test(message)) return 'Une semaine commence déjà à cette date : choisissez une autre date de début.'
  if (/weeks_tournament_id_number_key/.test(message)) return 'Cette semaine existe déjà : rechargez la page.'
  if (/duplicate key value/i.test(message)) return 'Cet élément existe déjà : rechargez la page, l\'action a peut-être déjà été faite.'
  if (/violates foreign key/i.test(message)) return 'Élément introuvable ou encore utilisé ailleurs : rechargez la page.'
  if (/violates check constraint/i.test(message)) return 'Valeur refusée par les règles du championnat.'
  if (/permission denied|row-level security|not authorized|Accès réservé/i.test(message))
    return /Accès réservé/.test(message) ? message : "Action non autorisée pour votre compte."
  if (/JWT expired|invalid JWT/i.test(message)) return 'Session expirée : reconnectez-vous.'
  if (/NetworkError|Load failed|timeout/i.test(message)) return 'Connexion instable : réessayez dans un instant.'
  return message
}
