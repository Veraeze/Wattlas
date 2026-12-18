import type { MapResponse } from '../api/types'

export interface Shift {
  code: string
  from: number
  to: number
  change: number
}

// Countries whose low-carbon share of electricity rose most between two map
// years. Small systems swing wildly (one new dam doubles a small island's
// share), so only countries generating at least `minTwh` are ranked.
export function biggestShifts(before: MapResponse, after: MapResponse, generation: MapResponse, minTwh = 10, count = 10): Shift[] {
  const was = new Map(before.values.filter((v) => v.value != null && v.year === before.year).map((v) => [v.code, v.value!]))
  const big = new Set(generation.values.filter((v) => (v.value ?? 0) >= minTwh).map((v) => v.code))
  return after.values
    .filter((v) => v.value != null && v.year === after.year && was.has(v.code) && big.has(v.code))
    .map((v) => ({ code: v.code, from: was.get(v.code)!, to: v.value!, change: v.value! - was.get(v.code)! }))
    .sort((a, b) => b.change - a.change)
    .slice(0, count)
}
