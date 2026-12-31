/** /podium : la page du podium, pour tous. */
import { Trophy } from 'lucide-react'
import { EmptyState, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { PodiumView } from './PodiumScreens'
import { usePodium } from './usePodium'

export default function PodiumPage() {
  const p = usePodium()
  if (p.loading) return <PageLoader />
  return (
    <div className="pb-6">
      <div className="-mx-4 flow-root bg-night-800 px-4"><PageHeader title="" back /></div>
      {p.error && <ErrorBox>Le podium n’a pas pu être chargé. Vérifie ta connexion.</ErrorBox>}
      {p.published ? <PodiumView p={p} /> : <EmptyState icon={Trophy} title="Pas encore de podium">Il s’affiche après le dernier combat du Roi.</EmptyState>}
    </div>
  )
}
