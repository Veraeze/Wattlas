// Everyday units next to TWh for oil and gas production. Approximate: the
// energy in a barrel or a cubic metre varies with the crude or the gas field,
// so these are shown as "≈" hints under the TWh figure, never instead of it.
//   oil: 1 barrel ≈ 1.7 MWh (5.8 million Btu)
//   gas: 1 billion m³ ≈ 10.4 TWh (Energy Institute conversion factors)
import type { Figure } from '../api/types'

const MWH_PER_BARREL = 1.7
const TWH_PER_BCM = 10.4

function compact(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toPrecision(2)} billion`
  if (n >= 1e6) return `${(n / 1e6).toPrecision(2)} million`
  if (n >= 1e3) return `${Math.round(n / 1e3).toLocaleString('en-GB')} thousand`
  return `${Math.round(n)}`
}

export function productionHint(figure: Pick<Figure, 'indicator' | 'value' | 'status'>): string | null {
  const twh = figure.value
  if (twh == null || twh <= 0 || (figure.status !== 'ok' && figure.status !== 'older_data')) return null
  if (figure.indicator === 'production.oil') {
    const perDay = (twh * 1e6) / MWH_PER_BARREL / 365
    return `≈ ${compact(perDay)} barrels a day`
  }
  if (figure.indicator === 'production.gas') {
    const bcm = twh / TWH_PER_BCM
    return `≈ ${bcm >= 10 ? Math.round(bcm) : bcm.toPrecision(2)} billion m³ a year`
  }
  return null
}
