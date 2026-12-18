// Number formatting. Figures are rounded for reading, never for storing.

const UNIT_SUFFIX: Record<string, string> = {
  '%': '%',
  TWh: ' TWh',
  kWh: ' kWh',
  GW: ' GW',
  'gCO₂e/kWh': ' g/kWh',
  'Mt CO₂e': ' Mt',
  'Mt CO₂': ' Mt',
}

export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

// Sensible precision by size: 0.42, 4.2, 42, 4,200.
export function smartDecimals(value: number): number {
  const abs = Math.abs(value)
  if (abs === 0) return 0
  if (abs < 1) return 2
  if (abs < 10) return 1
  return 0
}

export function formatPeople(value: number): string {
  if (value >= 1e9) return `${formatNumber(value / 1e9, 2)} billion`
  if (value >= 1e6) return `${formatNumber(value / 1e6, value >= 1e8 ? 0 : 1)} million`
  return formatNumber(value)
}

export function formatValue(value: number, unit: string): { number: string; unit: string } {
  if (unit === 'people') return { number: formatPeople(value), unit: '' }
  const decimals = unit === '%' ? (Math.abs(value) < 10 ? 1 : 0) : smartDecimals(value)
  return { number: formatNumber(value, decimals), unit: UNIT_SUFFIX[unit] ?? ` ${unit}` }
}

export function formatWithUnit(value: number, unit: string): string {
  const f = formatValue(value, unit)
  return `${f.number}${f.unit}`
}
