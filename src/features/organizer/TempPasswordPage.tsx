/** Organisateur : un mot de passe provisoire pour un joueur qui a oublié le sien (maquette MdpProvisoire). */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { giveTempPassword } from '../../lib/api'
import { ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { fetchContacts } from '../participation/api'
import { whatsappLink } from '../participation/phone'
import { OrgaTitle } from './parts'

/** Le message prêt à envoyer au joueur. */
const tempPasswordMessage = (password: string) =>
  `Ton mot de passe provisoire Chess IR : ${password}\nConnecte-toi avec, l’app te demandera d’en choisir un nouveau.`

export default function TempPasswordPage() {
  const { profileId = '' } = useParams()
  const { profiles } = useChampionship()
  const [phone, setPhone] = useState<string | null>(null)
  const [password, setPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetchContacts([profileId]).then((m) => setPhone(m.get(profileId) ?? null), () => setPhone(null))
  }, [profileId])

  const profile = profiles.get(profileId)
  if (!profile) return <PageLoader />

  async function generate() {
    setBusy(true)
    setError(null)
    try {
      setPassword((await giveTempPassword(profileId)).password)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back={`/organiser/joueurs/${profileId}`} />
      <OrgaTitle>Mot de passe provisoire</OrgaTitle>
      <p className="mt-3 text-[17px] font-semibold">Pour {profile.display_name}</p>
      <p className="mt-2 text-[17px] leading-snug text-muted">Son mot de passe actuel ne marchera plus. Il en choisira un nouveau à sa prochaine connexion.</p>
      <ErrorBox>{error}</ErrorBox>
      {!password ? (
        <button type="button" onClick={() => void generate()} disabled={busy} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
          {busy ? <Spinner className="text-night-950" /> : 'Générer'}
        </button>
      ) : (
        <>
          <p className="mt-6 rounded-[14px] bg-night-800 px-5 py-5 text-center font-display text-[30px] font-extrabold tracking-[-0.5px] select-all">{password}</p>
          <p className="mt-2 text-center text-[15px] text-muted">Il le remplace dès qu’il se connecte.</p>
          {phone ? (
            <>
              <a
                href={`${whatsappLink(phone)}?text=${encodeURIComponent(tempPasswordMessage(password))}`}
                target="_blank"
                rel="noreferrer"
                className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]"
              >
                Envoyer sur son WhatsApp
              </a>
              <p className="mt-3 text-[15px] leading-snug text-muted">
                Il part toujours au numéro de sa fiche, même si la demande vient d’un autre numéro. Personne ne peut prendre son compte.
              </p>
            </>
          ) : (
            <p className="mt-6 text-[17px] leading-snug">Pas de numéro WhatsApp dans sa fiche : donne-le-lui en privé, après avoir vérifié que c’est bien lui.</p>
          )}
        </>
      )}
    </div>
  )
}
