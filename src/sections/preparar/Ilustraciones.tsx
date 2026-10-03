/* Step illustrations for Cómo prepararlo (decorative). */

export function Scoop({ g }: { g: number }) {
  const h = 8 + g * 2.6
  return (
    <svg viewBox="0 0 84 96" aria-hidden="true">
      <path d={`M14 58 Q42 ${58 - h} 70 58 Z`} fill="#F1F0EA" />
      <path d="M10 58h64v6a24 24 0 0 1-24 24h-16a24 24 0 0 1-24-24z" fill="#FCEF00" />
      <rect x="72" y="60" width="12" height="7" fill="#FCEF00" />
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
