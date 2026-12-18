import { describe, expect, it } from 'vitest'
import type { MapResponse, SeriesResponse } from '../src/api/types'
import { niceScale, yearTicks } from '../src/charts/scale'
import { mixHistory, spreadLabels, widen } from '../src/lib/history'
import { changeSentence, windSolarSentence } from '../src/lib/sentence'
import { biggestShifts } from '../src/lib/shifts'
import mapGeneration from './fixtures/map-generation-2024.json'
import mapLow2015 from './fixtures/map-lowcarbon-2015.json'
import mapLow2024 from './fixtures/map-lowcarbon-2024.json'
import ngaHistory from './fixtures/series-NGA-history.json'
import worldTransition from './fixtures/series-world-transition.json'

const entity = { code: 'XXX', name: 'Testland', kind: 'country', continent: 'Africa', on_map: true, has_energy_mix: false } as const
const series = (rows: Record<string, [number, number][]>): SeriesResponse => ({
  entity,
  series: Object.entries(rows).map(([indicator, pts]) => ({
    indicator, label: '', unit: '%', base: null, source: 'ember', points: pts.map(([year, value]) => ({ year, value })),
  })),
})

describe('mix history', () => {
  it('folds bioenergy into one band and keeps whole years only', () => {
    const rows = mixHistory(
      series({
        'electricity.gas.share': [[2000, 60], [2001, 60], [2002, 50]],
        'electricity.hydro.share': [[2000, 38], [2001, 38], [2002, 30]],
        'electricity.bioenergy.share': [[2000, 2], [2001, 2], [2002, 1]],
      }),
      'electricity',
    )
    // 2002 adds up to 81 %: a gap in the data, so it is left out.
    expect(rows.map((r) => r.year)).toEqual([2000, 2001])
    expect(rows[0]).toMatchObject({ gas: 60, hydro: 38, other: 2, coal: 0 })
  })

  it('keeps only the latest unbroken run of years', () => {
    const rows = mixHistory(
      series({ 'electricity.gas.share': [[1990, 100], [1995, 100], [1996, 100], [1997, 100]] }),
      'electricity',
    )
    expect(rows.map((r) => r.year)).toEqual([1995, 1996, 1997])
  })

  it('charts Nigeria from 2000 to 2025, with gas growing', () => {
    const rows = mixHistory(ngaHistory as SeriesResponse, 'electricity')
    expect(rows[0].year).toBe(2000)
    expect(rows.at(-1)!.year).toBe(2025)
    expect(changeSentence('Nigeria', rows, 'electricity')).toBe('Fossil fuels made 62% of Nigeria’s electricity in 2000 and 69% in 2025.')
  })
})

describe('chart helpers', () => {
  it('lines up places by year, with gaps as null', () => {
    const rows = widen([
      { code: 'A', points: [{ year: 2000, value: 1 }, { year: 2001, value: 2 }] },
      { code: 'B', points: [{ year: 2001, value: 3 }] },
    ])
    expect(rows).toEqual([{ year: 2000, A: 1, B: null }, { year: 2001, A: 2, B: 3 }])
  })
  it('pushes overlapping labels apart and keeps them in the plot', () => {
    expect(spreadLabels([100, 105, 300], 18, 0, 400)).toEqual([100, 118, 300])
    expect(spreadLabels([395, 398], 18, 0, 400)).toEqual([382, 400])
  })
  it('rounds the axis top', () => {
    expect(niceScale(2391).top).toBeGreaterThanOrEqual(2391)
    expect(niceScale(37).ticks).toEqual([0, 10, 20, 30, 40])
    expect(yearTicks(1990, 2025)).toEqual([1990, 2000, 2010, 2020])
  })
})

describe('transition', () => {
  it('sums wind and solar for the headline', () => {
    expect(windSolarSentence(worldTransition as SeriesResponse)).toBe(
      'Wind and solar made 17% of the world’s electricity in 2025, up from 4.5% in 2015.',
    )
  })
  it('ranks only sizeable power systems', () => {
    const shifts = biggestShifts(mapLow2015 as MapResponse, mapLow2024 as MapResponse, mapGeneration as MapResponse)
    expect(shifts).toHaveLength(10)
    expect(shifts[0].code).toBe('PRT')
    for (let i = 1; i < shifts.length; i++) expect(shifts[i].change).toBeLessThanOrEqual(shifts[i - 1].change)
    const big = new Set(mapGeneration.values.filter((v) => (v.value ?? 0) >= 10).map((v) => v.code))
    expect(shifts.every((s) => big.has(s.code))).toBe(true)
  })
})

describe('transition headline for small shares', () => {
  it('says less than 1% instead of 0%', () => {
    const s = series({
      'electricity.wind.share': [[2015, 0], [2025, 0]],
      'electricity.solar.share': [[2015, 0.01], [2025, 0.4]],
    })
    expect(windSolarSentence(s)).toBe('Wind and solar made less than 1% of Testland’s electricity in 2025.')
  })
})
