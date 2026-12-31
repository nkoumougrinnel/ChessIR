/** Une Ombre haute me défie (maquette DefiHaute) : fond bleu, éclairs, son masque en grand. */
import type { ReactNode } from 'react'
import { ShadowMask } from '../shadows/ShadowMask'

/** L'éclair des maquettes, dessiné dans un carré de 50 × 84. */
const BOLT = 'M0 0L-26 44H-8L-20 84 24 30H4L20 0Z'
const MASK = 138

/** Le bandeau, qui passe sous l'en-tête de Ce soir. */
export function HighChallengeBand({ place, children }: { place: number; children: ReactNode }) {
  return (
    <div className="relative -mx-4 -mt-16 overflow-hidden bg-night-800 px-5 pt-20 pb-7">
      <svg aria-hidden viewBox="0 0 390 418" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 h-full w-full animate-eclair">
        <path transform="translate(60 60) scale(2.1)" d={BOLT} className="fill-night-500" />
        <path transform="translate(330 40) scale(2.6)" d={BOLT} className="fill-night-500" />
      </svg>
      <div className="relative">
        <ShadowMask place={place} size={MASK} />
        {children}
      </div>
    </div>
  )
}

/** « L'Ombre de la Foudre », « L'Ombre du Néant ». */
export const theMask = (maskName: string) => `L’${maskName}`
