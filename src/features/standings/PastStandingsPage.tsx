/** /classement/saison/:id : le classement final d'une saison terminée (novembre, décembre…). */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../state/auth'
import { fetchStandings } from '../../lib/api'
import type { StandingRow } from '../../lib/types'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { myPlace, orderStandings } from './rules'
import { capitalize, seasonMonth, useSeasons } from './seasons'
import { StandingsHero } from './StandingsHero'
import { StandingsTable } from './StandingsTable'

export default function PastStandingsPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const season = useSeasons()?.find((s) => s.id === id)
  const [rows, setRows] = useState<StandingRow[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!id) return
    fetchStandings(id)
      .then((r) => setRows(orderStandings(r, (pid) => r.find((x) => x.participant_id === pid)?.rating)))
      .catch(() => setError(true))
  }, [id])

  if (error) return <><PageHeader title="Classement" back /><ErrorBox>Impossible de charger ce classement. Vérifie ta connexion.</ErrorBox></>
  if (!rows || !season) return <PageLoader />
  const mine = rows.find((r) => r.profile_id === profile?.id)
  return (
    <>
      <PageHeader title={`Saison de ${seasonMonth(season)}`} back="/classement" />
      <StandingsHero title={`${capitalize(seasonMonth(season))}, classement final`} place={myPlace(rows, mine?.participant_id)} />
      <StandingsTable rows={rows} myProfileId={profile?.id} linkable={false} />
    </>
  )
}
