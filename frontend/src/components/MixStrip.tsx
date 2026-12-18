import type { Mix } from '../api/types'
import { formatNumber, formatWithUnit } from '../lib/format'
import { useSources } from '../lib/meta'
import { foldParts, SOURCE_COLOR, SOURCE_LABEL } from '../lib/sources'
import './MixStrip.css'

const INLINE_LABEL_MIN = 9 // percent: smaller segments are named in the key only

interface Props {
  title: string
  mix: Mix
  missingText: string
}

function pct(share: number): string {
  return share < 1 && share > 0 ? '<1%' : `${formatNumber(share, 0)}%`
}

// A proportion strip: one bar, split by source. Read left to right,
// fossil fuels first, then nuclear, then renewables.
export function MixStrip({ title, mix, missingText }: Props) {
  const sources = useSources()
  const source = sources[mix.source]?.publisher ?? mix.source
  const head = (
    <div className="mix-head">
      <h3>{title}</h3>
      {mix.status === 'ok' && mix.total?.value != null && (
        <span className="mix-total">
          {formatWithUnit(mix.total.value, mix.total.unit)} in {mix.year}
        </span>
      )}
    </div>
  )

  if (mix.status !== 'ok') {
    const note =
      mix.status === 'no_data_for_year' ? `No breakdown for ${mix.year}. The latest is ${mix.latest_year}.` : missingText
    return (
      <section className="mix mix-empty">
        {head}
        <div className="mix-bar-empty" />
        <p className="mix-note">{note}</p>
      </section>
    )
  }

  const parts = foldParts(mix.parts).filter((p) => p.share > 0.05)
  const total = parts.reduce((sum, p) => sum + p.share, 0)
  const starts = parts.map((_, i) => (parts.slice(0, i).reduce((sum, p) => sum + p.share, 0) / total) * 100)
  return (
    <section className="mix">
      {head}
      <div className="mix-bar" role="img" aria-label={parts.map((p) => `${SOURCE_LABEL[p.key]} ${pct(p.share)}`).join(', ')}>
        {parts.map((p, i) => (
          <div
            key={p.key}
            // Labels near the right edge hang leftwards so they stay inside the page.
            className={['mix-seg', p.share >= 25 && 'wide', starts[i] > 75 && 'at-end'].filter(Boolean).join(' ')}
            style={{ flexGrow: p.share, background: SOURCE_COLOR[p.key] }}
          >
            {p.share >= INLINE_LABEL_MIN && (
              <span className="mix-seg-label">
                <span>{SOURCE_LABEL[p.key]}</span>
                <strong>{pct(p.share)}</strong>
              </span>
            )}
          </div>
        ))}
      </div>
      <ul className="mix-key">
        {parts.map((p) => (
          <li key={p.key}>
            <i style={{ background: SOURCE_COLOR[p.key] }} />
            {SOURCE_LABEL[p.key]} <span>{pct(p.share)}</span>
          </li>
        ))}
      </ul>
      <p className="mix-source">{source}</p>
    </section>
  )
}
