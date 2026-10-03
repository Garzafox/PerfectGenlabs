/* Step illustrations for Cómo prepararlo (decorative). */

/* a spoon seen from above, tilted up-right: oval bowl, tapered handle; the powder mound grows with the serving (5–10 g) */
export function Scoop({ g }: { g: number }) {
  const rx = Math.min(15, 5 + g)
  const ry = rx * 0.68
  return (
    <svg viewBox="0 0 84 96" aria-hidden="true">
      <g transform="rotate(-30 42 48)">
        <path d="M37 45.6C43 46.6 47 46.9 52 46.6L78 44.6a4.4 4.4 0 0 1 0 8.8L52 51.4C47 51.1 43 51.4 37 52.4Z" fill="#FCEF00" />
        <ellipse cx="21" cy="48" rx="18" ry="13" fill="#FCEF00" />
        <ellipse cx="21.5" cy="48" rx="14.5" ry="10" fill="#D9CD00" />
        <ellipse cx="21" cy="48.5" rx={rx} ry={ry} fill="#F1F0EA" />
        <ellipse cx={21 - rx * 0.3} cy={48 - ry * 0.3} rx={rx * 0.45} ry={ry * 0.4} fill="#fff" />
      </g>
    </svg>
  )
}

const nivel = (ml: number) => 82 - (ml / 300) * 66
export function Vaso({ ml }: { ml: number }) {
  const lvl = nivel(ml)
  const inset = ((lvl - 10) / 78) * 6
  return (
    <svg viewBox="0 0 84 96" aria-hidden="true">
      <path d="M16 10h52l-6 78H22z" fill="none" stroke="#fff" strokeWidth="3" />
      <path d={`M${16 + inset} ${lvl}H${68 - inset}L62 88H22z`} fill="#FCEF00" opacity=".9" />
      {[236, 296].map((m) => (
        <line key={m} x1="70" x2="78" y1={nivel(m)} y2={nivel(m)} stroke={m === ml ? '#FCEF00' : '#666'} strokeWidth="2" />
      ))}
    </svg>
  )
}

export const ANILLO = 201.06 // 2π × 32
export function Anillo({ restante, animar }: { restante: number; animar: boolean }) {
  return (
    <svg viewBox="0 0 84 96" aria-hidden="true">
      <circle cx="42" cy="48" r="32" fill="none" stroke="#333" strokeWidth="8" />
      <circle
        cx="42"
        cy="48"
        r="32"
        fill="none"
        stroke="#FCEF00"
        strokeWidth="8"
        strokeDasharray={ANILLO}
        strokeDashoffset={((ANILLO * (30 - restante)) / 30).toFixed(2)}
        transform="rotate(-90 42 48)"
        style={{ transition: animar ? 'stroke-dashoffset 1s linear' : 'none' }}
      />
      <text x="42" y="56" textAnchor="middle" fontFamily="Big Shoulders Display, sans-serif" fontWeight="900" fontSize="24" fill="#fff">
        {restante}
      </text>
    </svg>
  )
}
