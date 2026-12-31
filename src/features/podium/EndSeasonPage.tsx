/** /organiser/terminer : terminer la saison, en écrivant TERMINER (maquette Confirmer). */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { OrgaTitle } from '../organizer/parts'
import { useAction } from '../organizer/useAction'
import { InfoRows } from '../participation/ui'
import { OutlineLink } from '../tonight/parts'
import { endSeason, fetchOrgaPrizes, fetchPending } from './api'
import { allSent, CONFIRM_WORD } from './rules'

export default function EndSeasonPage() {
  const { tournament, reload } = useChampionship()
  const navigate = useNavigate()
  const [state, setState] = useState<{ pending: number; sent: boolean; podium: boolean } | null>(null)
  const [word, setWord] = useState('')
  const act = useAction(reload)
  const id = tournament?.id
  useEffect(() => {
    if (!id) return
    Promise.all([fetchPending(id), fetchOrgaPrizes(id)]).then(
      ([pending, prizes]) => setState({ pending, sent: allSent(prizes), podium: prizes.length > 0 }),
      () => setState({ pending: 0, sent: false, podium: false }),
    )
  }, [id])
  if (!tournament || !state) return <PageLoader />
  const ready = state.pending === 0 && state.sent && word.trim().toUpperCase() === CONFIRM_WORD

  async function finish() {
    if (await act.run(() => endSeason(tournament!.id))) navigate('/organiser')
  }
  return (
    <div className="pb-6">
      <PageHeader title="" back />
      <OrgaTitle>Terminer la saison ?</OrgaTitle>
      <InfoRows
        rows={[
          ['Matchs non joués', state.pending > 0 ? `${state.pending}, à régler avant` : 'Aucun'],
          ['Prix', !state.podium ? 'Podium à publier avant' : state.sent ? 'Tous envoyés' : 'À envoyer avant'],
          ['Classement', 'Figé'],
          ['Ombres', 'Gardées pour la suite'],
        ]}
      />
      <p className="mt-6 text-[17px] leading-snug">On ne peut pas revenir en arrière. Écris {CONFIRM_WORD} pour confirmer.</p>
      <label htmlFor="end-word" className="label mt-4 block">Confirmation</label>
      <input id="end-word" className="input" autoComplete="off" autoCapitalize="characters" placeholder={CONFIRM_WORD} value={word} onChange={(e) => setWord(e.target.value)} />
      <ErrorBox>{act.error}</ErrorBox>
      <button
        type="button"
        onClick={() => void finish()}
        disabled={act.busy || !ready}
        className="mt-4 grid h-[58px] w-full place-items-center rounded-[14px] bg-loss font-display text-[20px] font-bold text-night-950 disabled:opacity-50"
      >
        {act.busy ? <Spinner className="text-night-950" /> : 'Terminer la saison'}
      </button>
      <OutlineLink onClick={() => navigate(-1)}>Annuler</OutlineLink>
    </div>
  )
}
