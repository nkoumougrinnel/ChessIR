/** Le cavalier de l'icône de janvier, seul, pour les écrans vides. */
export function Knight({ size = 120, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="38 18 134 165" width={size} height={(size * 165) / 134} className={className} fill="currentColor" aria-hidden>
      <path d="M76 38C66 74 64 118 70 162H50C45 128 48 98 58 76 65 61 73 50 76 38Z" />
      <path
        fillRule="evenodd"
        d="M74 162C68 118 71 76 80 48 85 38 91 29 95 18 99 32 107 40 119 45 143 55 161 72 171 92 177 106 168 120 154 118 143 117 135 111 125 111 119 120 131 131 140 143 146 151 149 156 150 162H112C112 148 109 136 101 124 106 138 107 150 106 162ZM113 71C121 66 131 70 135 78 127 83 117 80 113 71ZM153 97C151 101 153 105 158 105 160 101 158 97 153 97Z"
      />
      <rect x="38" y="169" width="124" height="14" rx="5" />
    </svg>
  )
}
