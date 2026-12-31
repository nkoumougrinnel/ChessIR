/** Le jeton : un anneau doré et un losange (maquette Mes jetons). */
export function TokenIcon({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width={size} height={size} className={className}>
      <circle cx="24" cy="24" r="20" fill="none" stroke="var(--color-gold-400)" strokeWidth="5" />
      <path d="M24 13L35 24 24 35 13 24Z" fill="var(--color-gold-400)" />
    </svg>
  )
}
