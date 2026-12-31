/** Organisateur : les 12 Ombres et le Roi de la saison, à proposer puis publier. */
import { PageHeader } from '../../components/ui'
import AdminShadows from '../shadows/AdminShadows'
import { OrgaTitle } from './parts'

export default function ShadowsPage() {
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/saison" />
      <OrgaTitle className="mb-4">Les Ombres</OrgaTitle>
      <AdminShadows />
    </div>
  )
}
