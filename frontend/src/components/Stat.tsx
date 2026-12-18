import type { Figure } from '../api/types'
import { formatValue } from '../lib/format'
import { useSources } from '../lib/meta'
import './Stat.css'

interface Props {
  figure: Figure
  label?: string        // overrides the API label where context needs it
  size?: 'large' | 'small'
  zeroText?: string     // e.g. "None" for production
  hint?: string | null  // an everyday-unit equivalent, e.g. barrels a day
}

// One figure: value, unit, and underneath it the year and source it comes from.
export function Stat({ figure, label, size = 'large', zeroText, hint }: Props) {
  const sources = useSources()
  const source = sources[figure.source]?.publisher ?? figure.source
  const name = label ?? figure.label
  // A custom label already says what the percentage is of.
  const base = figure.base && !label ? ` ${figure.base}` : ''

  let body: React.ReactNode
  let note: string
  if (figure.status === 'not_published') {
    body = <span className="stat-missing">Not reported</span>
    note = source
  } else if (figure.status === 'no_data_for_year') {
    body = <span className="stat-missing">No data</span>
    note = `for ${figure.year} · latest ${figure.latest_year}`
  } else if (figure.value === 0 && zeroText) {
    body = <span className="stat-missing">{zeroText}</span>
    note = `${figure.year} · ${source}`
  } else {
    const f = formatValue(figure.value ?? 0, figure.unit)
    body = (
      <>
        <span className="stat-number">{f.number}</span>
        {f.unit === '%' ? <span className="stat-number stat-percent">%</span> : f.unit && <span className="stat-unit">{f.unit.trim()}</span>}
      </>
    )
    note = `${figure.year} · ${source}${figure.status === 'older_data' ? ' · older data' : ''}`
  }

  return (
    <div className={`stat stat-${size}`}>
      <div className="stat-label">
        {name}
        {base && figure.unit === '%' && <span className="stat-base">{base}</span>}
      </div>
      <div className="stat-value">{body}</div>
      {hint && <div className="stat-hint">{hint}</div>}
      <div className="stat-note">{note}</div>
    </div>
  )
}
