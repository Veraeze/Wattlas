// Turns API series into rows a chart can draw.
import type { Point, SeriesResponse } from '../api/types'
import { foldParts, SOURCE_ORDER, type SourceKey } from './sources'

export type MixFamily = 'electricity' | 'energy'

const RAW_KEYS: Record<MixFamily, string[]> = {
  electricity: ['coal', 'oil', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'bioenergy', 'other_renewables'],
  energy: ['coal', 'oil', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'biofuels', 'other_renewables'],
}

export const mixIndicators = (family: MixFamily) => RAW_KEYS[family].map((k) => `${family}.${k}.share`)

export type MixRow = { year: number } & Partial<Record<SourceKey, number>>

// A year is drawn only when its shares add up to a whole (98–102 %). Only the
// latest unbroken run of such years is kept, so the chart never bridges a gap
// in the data with a made-up slope.
export function mixHistory(response: SeriesResponse, family: MixFamily): MixRow[] {
  const byYear = new Map<number, { key: string; share: number; amount: null }[]>()
  for (const s of response.series) {
    const [fam, key] = s.indicator.split('.')
    if (fam !== family || !RAW_KEYS[family].includes(key)) continue
    for (const p of s.points) {
      const list = byYear.get(p.year) ?? []
      list.push({ key, share: p.value, amount: null })
      byYear.set(p.year, list)
    }
  }
  const complete: MixRow[] = []
  for (const year of [...byYear.keys()].sort((a, b) => a - b)) {
    const parts = foldParts(byYear.get(year)!)
    const total = parts.reduce((sum, p) => sum + p.share, 0)
    if (total < 98 || total > 102) continue
    const row: MixRow = { year }
    for (const k of SOURCE_ORDER) row[k] = 0
    for (const p of parts) row[p.key] = p.share
    complete.push(row)
  }
  let start = complete.length - 1
  while (start > 0 && complete[start - 1].year === complete[start].year - 1) start--
  return complete.slice(Math.max(start, 0))
}

// Several places' values for one indicator, one row per year.
export type WideRow = { year: number } & Record<string, number | null>

export function widen(series: { code: string; points: Point[] }[]): WideRow[] {
  const years = new Set<number>()
  for (const s of series) for (const p of s.points) years.add(p.year)
  return [...years]
    .sort((a, b) => a - b)
    .map((year) => {
      const row: WideRow = { year } as WideRow
      for (const s of series) row[s.code] = s.points.find((p) => p.year === year)?.value ?? null
      return row
    })
}

// Pushes end-of-line labels apart so none overlap. Input: wanted y in pixels.
export function spreadLabels(ys: number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < order.length; k++) order[k].y = Math.max(order[k].y, order[k - 1].y + gap)
  const overflow = order.length ? order[order.length - 1].y - max : 0
  if (overflow > 0) for (const o of order) o.y -= overflow
  for (let k = order.length - 2; k >= 0; k--) order[k].y = Math.min(order[k].y, order[k + 1].y - gap)
  for (const o of order) o.y = Math.max(o.y, min)
  const out = new Array<number>(ys.length)
  for (const o of order) out[o.i] = o.y
  return out
}
