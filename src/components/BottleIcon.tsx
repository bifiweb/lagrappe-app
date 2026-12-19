// Petit picto de bouteille coloré selon le type de vin (remplace l'emoji 🍾, identique pour tous les vins)
const COLORS: Record<string, { body: string; edge: string; cap: string }> = {
  blanc:    { body: '#e3cb62', edge: '#a88f2a', cap: '#8a7420' },
  rouge:    { body: '#7a2330', edge: '#4e121b', cap: '#3a0f15' },
  rose:     { body: '#eba0ad', edge: '#c06a7a', cap: '#a24f60' },
  mousseux: { body: '#d9d08a', edge: '#9b9145', cap: '#c8a74a' },
}

export default function BottleIcon({ type, size = 32 }: { type?: string | null; size?: number }) {
  const c = COLORS[type ?? ''] ?? COLORS.rouge
  return (
    <svg width={size * 0.4} height={size} viewBox="0 0 24 60" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      {/* Bouteille */}
      <path d="M9 3h6v13c0 3.5 6 5.5 6 11.5V56a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V27.5C3 21.5 9 19.5 9 16z"
        fill={c.body} stroke={c.edge} strokeWidth="1.2" strokeLinejoin="round" />
      {/* Capsule */}
      <rect x="8.4" y="2" width="7.2" height="9" rx="1.2" fill={c.cap} />
      {/* Étiquette */}
      <rect x="5.5" y="34" width="13" height="13" rx="1.5" fill="#fff" opacity=".92" />
      <rect x="8" y="38.5" width="8" height="1.4" rx=".7" fill={c.edge} opacity=".55" />
      <rect x="9.5" y="41.5" width="5" height="1.4" rx=".7" fill={c.edge} opacity=".35" />
      {/* Reflet */}
      <path d="M6 29v20" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
