/** Une page d'une fonction éteinte par l'organisateur : un message à la place. */
import type { ReactNode } from 'react'
import { Store } from 'lucide-react'
import { useChampionship } from '../state/championship'
import type { Feature } from '../lib/features'
import { EmptyState, PageHeader } from './ui'

const CLOSED: Partial<Record<Feature, string>> = { shop: 'La boutique est fermée' }

export function FeatureGate({ feature, children }: { feature: Feature; children: ReactNode }) {
  const { features, loading } = useChampionship()
  if (loading || features[feature]) return <>{children}</>
  return (
    <>
      <PageHeader title="" back />
      <EmptyState icon={Store} title={CLOSED[feature] ?? 'Cette fonction est éteinte'}>L’organisateur l’a mise en pause. Tes jetons sont gardés.</EmptyState>
    </>
  )
}
