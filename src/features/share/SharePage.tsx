/**
 * Un écran de partage (maquettes Partager…) : l'image, « Partager » avec
 * l'outil du téléphone, « Enregistrer l'image », et une phrase d'explication.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ErrorBox, PageLoader } from '../../components/ui'
import { BigButton } from '../participation/ui'
import { OutlineLink } from '../tonight/parts'

export interface ShareSpec {
  title: string
  filename: string
  /** La légende qui accompagne l'image (le lien de l'app est ajouté). */
  text: string
  note: string
  saveLabel?: string
  build: () => Promise<Blob>
}

export function SharePage({ spec, back = -1 }: { spec: ShareSpec | null; back?: string | -1 }) {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!spec) return
    let made: string | null = null
    spec.build().then(
      (blob) => {
        made = URL.createObjectURL(blob)
        setUrl(made)
        setFile(new File([blob], spec.filename, { type: 'image/png' }))
      },
      () => setError('L’image n’a pas pu être préparée.'),
    )
    return () => {
      if (made) URL.revokeObjectURL(made)
    }
  }, [spec])

  async function share() {
    if (!file || !spec) return
    const text = `${spec.text}\n${window.location.origin}`
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text })
      else save()
    } catch {
      /* partage annulé */
    }
  }
  function save() {
    if (!url || !spec) return
    const a = document.createElement('a')
    a.href = url
    a.download = spec.filename
    a.click()
  }

  return (
    <div className="pb-6">
      <div className="mt-2 flex items-center gap-2">
        {back === -1 ? (
          <button onClick={() => history.back()} aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={26} /></button>
        ) : (
          <Link to={back} aria-label="Retour" className="-ml-2 grid size-11 place-items-center"><ChevronLeft size={26} /></Link>
        )}
        <h1 className="text-[17px] font-semibold">{spec?.title ?? 'Partager'}</h1>
      </div>
      {error ? (
        <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
      ) : !url ? (
        <PageLoader />
      ) : (
        <>
          <img src={url} alt="" className="mx-auto mt-3 w-[68%] max-w-[300px] rounded-[14px] border border-night-400" />
          <BigButton onClick={() => void share()}>Partager</BigButton>
          <OutlineLink onClick={save}>{spec?.saveLabel ?? 'Enregistrer l’image'}</OutlineLink>
          <p className="mt-4 text-center text-[15px] leading-snug text-muted">{spec?.note}</p>
        </>
      )}
    </div>
  )
}
