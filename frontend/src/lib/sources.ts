// One colour per energy source, the same on every chart, strip and legend.
// Validated as an 8-slot categorical palette on the dark ground (#131416):
// lightness band, chroma floor, colour-blind separation (worst adjacent ΔE 9.2)
// and normal-vision separation (15.1) all pass. Coal sits just under 3:1
// contrast, so every mix is always shown with written labels as well.

export const SOURCE_ORDER = ['coal', 'oil', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'other'] as const
export type SourceKey = (typeof SOURCE_ORDER)[number]

export const SOURCE_COLOR: Record<SourceKey, string> = {
  coal: '#ac2a00',
  oil: '#e44b5d',
  gas: '#d58800',
  nuclear: '#987abd',
  hydro: '#0366ad',
  wind: '#0babae',
  solar: '#a39a0a',
  other: '#1d8538',
}

export const SOURCE_LABEL: Record<SourceKey, string> = {
  coal: 'Coal',
  oil: 'Oil',
  gas: 'Gas',
  nuclear: 'Nuclear',
  hydro: 'Hydro',
  wind: 'Wind',
  solar: 'Solar',
  other: 'Bioenergy and other',
}

export const FOSSIL = new Set<SourceKey>(['coal', 'oil', 'gas'])

// The API lists bioenergy (electricity) or biofuels (energy) separately from
// "other renewables". Eight colours is the most a reader can tell apart, so
// both fold into one slot.
const FOLD: Record<string, SourceKey> = { bioenergy: 'other', biofuels: 'other', other_renewables: 'other' }

export interface StripPart {
  key: SourceKey
  share: number
  amount: number | null
}

export function foldParts(parts: { key: string; share: number; amount: number | null }[]): StripPart[] {
  const merged = new Map<SourceKey, StripPart>()
  for (const p of parts) {
    const key = (FOLD[p.key] ?? p.key) as SourceKey
    const prev = merged.get(key)
    merged.set(key, {
      key,
      share: (prev?.share ?? 0) + p.share,
      amount: prev?.amount == null && p.amount == null ? null : (prev?.amount ?? 0) + (p.amount ?? 0),
    })
  }
  return SOURCE_ORDER.filter((k) => merged.has(k)).map((k) => merged.get(k)!)
}
