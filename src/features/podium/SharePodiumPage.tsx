/** /partager/podium : le podium et les distinctions sur une seule image (maquette PartagerPodium). */
import { useMemo } from 'react'
import { ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { podiumPoster } from '../share/podiumPoster'
import { SharePage, type ShareSpec } from '../share/SharePage'
import { seasonMonth, seasonTitle } from '../standings/seasons'
import { usePodium } from './usePodium'

export default function SharePodiumPage() {
  const p = usePodium()
  const { tournament } = useChampionship()
  const spec = useMemo<ShareSpec | null>(() => {
    if (!tournament || !p.published) return null
    const month = seasonMonth(tournament)
    const top = p.top.map((r) => ({ name: r.display_name, points: r.points }))
    return {
      title: 'Partager le podium',
      filename: 'chessir-podium.png',
      text: `Le podium de ${month} sur Chess IR : ${top[0]?.name} gagne le mois.`,
      note: 'Le podium et les distinctions sur une seule image.',
      build: () =>
        podiumPoster({
          title: `Podium de ${month}`,
          top,
          distinctions: p.distinctions.map((d) => [d.achievement?.name ?? '', d.winner ?? 'Personne'] as [string, string]),
          label: seasonTitle(tournament),
        }),
    }
  }, [tournament, p.published, p.top, p.distinctions])
  if (p.loading) return <PageLoader />
  if (!p.published) return <><PageHeader title="" back /><ErrorBox>Le podium n’est pas encore publié.</ErrorBox></>
  return <SharePage spec={spec} />
}
