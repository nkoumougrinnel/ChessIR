/** Le jeton : un anneau et un losange, dorés (maquette Mes jetons) ou de la couleur du texte (en-tête de Ce soir). */
export function TokenIcon({ size = 24, className, color = 'var(--color-gold-400)' }: { size?: number; className?: string; color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width={size} height={size} className={className}>
      <circle cx="24" cy="24" r="20" fill="none" stroke={color} strokeWidth="5" />
      <path d="M24 13L35 24 24 35 13 24Z" fill={color} />
    </svg>
  )
}
