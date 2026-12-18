import { useId } from 'react'
import './YearRuler.css'

interface Props {
  first: number
  last: number
  value: number | null         // null = "latest" (only when allowLatest)
  onChange: (year: number | null) => void
  allowLatest?: boolean
  label?: string
}

// An atlas scale bar that doubles as the year control. The visible ruler is
// drawn in SVG; a native range input sits on top of it, so dragging, clicking,
// arrow keys and screen readers all work without custom handling.
export function YearRuler({ first, last, value, onChange, allowLatest = false, label = 'Year' }: Props) {
  const id = useId()
  const max = allowLatest ? last + 1 : last
  const position = value ?? max
  const span = Math.max(1, max - first)
  const x = (year: number) => ((year - first) / span) * 100

  const years: number[] = []
  for (let y = first; y <= last; y++) years.push(y)
  const labelEvery = last - first > 60 ? 20 : last - first > 25 ? 10 : 5
  // With a Latest notch the last year goes unlabelled, so the two never collide.
  const shown = value === null ? 'Latest' : String(value)

  return (
    <div className="ruler">
      <label className="ruler-label" htmlFor={id}>
        {label}
      </label>
      <div className="ruler-track">
        <svg className="ruler-svg" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 24">
          {years.map((y) => {
            const major = y % labelEvery === 0
            return (
              <line key={y} x1={x(y)} x2={x(y)} y1={major ? 4 : 12} y2={20} className={y <= position ? 'tick on' : 'tick'} vectorEffect="non-scaling-stroke" />
            )
          })}
          <line x1={0} x2={x(last)} y1={20} y2={20} className="base" vectorEffect="non-scaling-stroke" />
          {allowLatest && <line x1={x(max)} x2={x(max)} y1={4} y2={20} className={value === null ? 'latest on' : 'latest'} vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="ruler-ticks" aria-hidden="true">
          {years
            .filter((y) => y % labelEvery === 0 && y !== last && last - y >= labelEvery / 2)
            .map((y) => (
              <span key={y} style={{ left: `${x(y)}%` }}>
                {y}
              </span>
            ))}
          {!allowLatest && <span style={{ left: `${x(last)}%` }}>{last}</span>}
          {allowLatest && value !== null && (
            <span className="ruler-latest" style={{ left: `${x(max)}%` }}>
              Latest
            </span>
          )}
        </div>
        <output className="ruler-value" htmlFor={id} style={{ left: `${x(position)}%` }}>
          {shown}
        </output>
        <input
          id={id}
          type="range"
          min={first}
          max={max}
          step={1}
          value={position}
          aria-valuetext={shown}
          onChange={(e) => {
            const y = Number(e.target.value)
            onChange(allowLatest && y === max ? null : y)
          }}
        />
      </div>
    </div>
  )
}
