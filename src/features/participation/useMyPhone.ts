/** Mon numéro WhatsApp, à afficher et corriger depuis « Modifier mon profil ». */
import { useEffect, useState } from 'react'
import { fetchMyPhone, saveMyPhone } from './api'
import { formatPhone, normalizePhone } from './phone'

export function useMyPhone() {
  const [saved, setSaved] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetchMyPhone()
      .then((p) => {
        setSaved(p)
        setValue(p ? formatPhone(p) : '')
      })
      .catch(() => undefined) // le champ reste vide : le joueur peut le remplir
      .finally(() => setLoaded(true))
  }, [])

  const normalized = normalizePhone(value)
  const changed = loaded && value.trim() !== '' && normalized !== saved
  return {
    value,
    setValue,
    loaded,
    invalid: value.trim() !== '' && !normalized,
    /** Enregistre seulement si le numéro a changé. */
    save: async () => {
      if (changed) setSaved(await saveMyPhone(value))
    },
  }
}
