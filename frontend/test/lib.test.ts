import { describe, expect, it } from 'vitest'
import type { Figure } from '../src/api/types'
import { productionHint } from '../src/lib/equivalents'
import type { Mix } from '../src/api/types'
import { formatPeople, formatValue, formatWithUnit } from '../src/lib/format'
import { classIndex, colorFor, MAP_INDICATORS, RAMPS, ZERO_COLOR } from '../src/lib/mapIndicators'
import { parse } from '../src/lib/router'
import { electricitySentence } from '../src/lib/sentence'
import { foldParts } from '../src/lib/sources'

describe('format', () => {
  it('rounds by size and keeps the unit', () => {
    expect(formatWithUnit(164494.1, 'TWh')).toBe('164,494 TWh')
    expect(formatWithUnit(8.88, 'TWh')).toBe('8.9 TWh')
    expect(formatWithUnit(0.28, 'GW')).toBe('0.28 GW')
    expect(formatWithUnit(455.71, 'gCO₂e/kWh')).toBe('456 g/kWh')
  })
  it('shows small percentages with one decimal', () => {
    expect(formatValue(8.745, '%')).toEqual({ number: '8.7', unit: '%' })
    expect(formatValue(68.68, '%')).toEqual({ number: '69', unit: '%' })
  })
  it('writes people in words', () => {
    expect(formatPeople(237527788)).toBe('238 million')
    expect(formatPeople(5_600_000)).toBe('5.6 million')
    expect(formatPeople(8.16e9)).toBe('8.16 billion')
  })
})

describe('source colours', () => {
  it('fold bioenergy and other renewables into one slot, in a fixed order', () => {
    const folded = foldParts([
      { key: 'hydro', share: 30, amount: 12 },
      { key: 'gas', share: 60, amount: 24 },
      { key: 'bioenergy', share: 4, amount: 1 },
      { key: 'other_renewables', share: 6, amount: null },
    ])
    expect(folded.map((p) => p.key)).toEqual(['gas', 'hydro', 'other'])
    expect(folded[2]).toEqual({ key: 'other', share: 10, amount: 1 })
  })
})

describe('map classes', () => {
  const lowCarbon = MAP_INDICATORS.find((i) => i.id === 'electricity.low_carbon.share')!
  const oil = MAP_INDICATORS.find((i) => i.id === 'production.oil')!
  it('puts values in five classes', () => {
    expect(classIndex(5, [20, 40, 60, 80])).toBe(0)
    expect(classIndex(40, [20, 40, 60, 80])).toBe(2)
    expect(classIndex(99, [20, 40, 60, 80])).toBe(4)
  })
  it('keeps no data apart from zero', () => {
    expect(colorFor(null, oil)).toBeNull()
    expect(colorFor(0, oil)).toBe(ZERO_COLOR)
    expect(colorFor(0, lowCarbon)).toBe(RAMPS.clean[0])
  })
})

describe('router', () => {
  it('reads the four pages', () => {
    expect(parse('/')).toEqual({ page: 'atlas' })
    expect(parse('/country/nga')).toEqual({ page: 'country', code: 'NGA' })
    expect(parse('/compare')).toEqual({ page: 'compare' })
    expect(parse('/nowhere')).toEqual({ page: 'missing' })
  })
})

describe('sentence', () => {
  const mix = (parts: [string, number][]): Mix => ({
    family: 'electricity', status: 'ok', year: 2025, latest_year: null, total: null, source: 'ember',
    parts: parts.map(([key, share]) => ({ key, label: key, share, amount: null })),
  })
  it('names the biggest source', () => {
    expect(electricitySentence('Nigeria', mix([['gas', 68.7], ['hydro', 31.3]]))).toBe(
      'Gas generates 69% of Nigeria’s electricity.',
    )
  })
  it('handles the folded slot and near-totals', () => {
    expect(electricitySentence('Iceland', mix([['hydro', 70], ['other_renewables', 30]]))).toBe(
      'Hydro generates 70% of Iceland’s electricity.',
    )
    expect(electricitySentence('Paraguay', mix([['hydro', 99.8]]))).toBe(
      'Almost all of Paraguay’s electricity comes from hydro.',
    )
  })
  it('says nothing without a mix', () => {
    expect(electricitySentence('X', { ...mix([]), status: 'not_published' })).toBeNull()
  })
})

describe('production hints', () => {
  const fig = (indicator: string, value: number | null, status = 'ok') =>
    ({ indicator, value, status, year: 2025, unit: 'TWh', label: '', source: 'energy_institute', base: null, latest_year: null }) as unknown as Figure
  it('turns TWh into barrels a day and cubic metres', () => {
    expect(productionHint(fig('production.oil', 977))).toBe('≈ 1.6 million barrels a day')
    expect(productionHint(fig('production.gas', 508))).toBe('≈ 49 billion m³ a year')
  })
  it('stays quiet for coal, zero and missing data', () => {
    expect(productionHint(fig('production.coal', 8.9))).toBeNull()
    expect(productionHint(fig('production.oil', 0))).toBeNull()
    expect(productionHint(fig('production.oil', null, 'not_published'))).toBeNull()
  })
})
