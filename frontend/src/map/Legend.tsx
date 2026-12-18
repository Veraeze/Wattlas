import { formatNumber } from '../lib/format'
import { RAMPS, ZERO_COLOR, type MapIndicator } from '../lib/mapIndicators'
import './Legend.css'

const UNIT: Record<string, string> = { '%': '%', kWh: ' kWh', TWh: ' TWh', 'gCO₂e/kWh': ' g' }

function compact(value: number): string {
  return value >= 1000 ? `${formatNumber(value / 1000, 0)}k` : formatNumber(value, 0)
}

export function Legend({ indicator, unit, unitLabel }: { indicator: MapIndicator; unit: string; unitLabel: string }) {
  const colors = RAMPS[indicator.ramp]
  const suffix = UNIT[unit] ?? ''
  return (
    <div className="legend">
      <div className="legend-title">{unitLabel}</div>
      <div className="legend-steps">
        {colors.map((c, i) => (
          <div key={c} className="legend-step">
            <i style={{ background: c }} />
            {i < indicator.breaks.length && <span>{compact(indicator.breaks[i])}{i === 0 ? suffix : ''}</span>}
          </div>
        ))}
      </div>
      <div className="legend-extra">
        {indicator.zeroIsNone && (
          <span>
            <i style={{ background: ZERO_COLOR }} /> None
          </span>
        )}
        <span>
          <i className="legend-hatch" /> No data
        </span>
      </div>
    </div>
  )
}
