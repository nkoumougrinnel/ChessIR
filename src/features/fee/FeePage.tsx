/** /cotisation : depuis le rappel de « Ce soir », une notification, ou « Moi ». */
import { CircleDollarSign } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { EmptyState, PageHeader, PageLoader } from '../../components/ui'
import { FeeFlow } from './FeeFlow'

export default function FeePage() {
  const { session } = useAuth()
  const { loading, participants } = useChampionship()
  if (loading) return <PageLoader />
  // `participants` compte aussi les nouveaux joueurs en attente, contrairement à `me`.
  const mine = participants.find((p) => p.profile_id === session?.user.id && p.status !== 'suspended')
  return (
    <>
      <PageHeader title="" back />
      {mine ? (
        <FeeFlow pending={mine.status === 'pending'} />
      ) : (
        <EmptyState icon={CircleDollarSign} title="Pas de cotisation à payer">
          Participe d'abord à la saison : la cotisation vient ensuite.
        </EmptyState>
      )}
    </>
  )
}
