import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { spreadLabels, type MixRow } from '../lib/history'
import { SOURCE_COLOR, SOURCE_LABEL, SOURCE_ORDER } from '../lib/sources'
import { Tip } from './Tip'
import { yearTicks } from './scale'
import './charts.css'
import { useNarrow } from './useNarrow'

const HEIGHT = 340
const TOP = 8
const AXIS = 28
const PLOT = HEIGHT - TOP - AXIS
const LABEL_WIDTH = 132
const LABEL_MIN = 5 // % of the mix needed to earn a label at the right edge

const pct = (v: number) => (v > 0 && v < 1 ? '<1%' : `${Math.round(v)}%`)

interface Props {
  rows: MixRow[]
  year: number | null              // the year chosen on the ruler (null = latest)
  onYear?: (year: number) => void  // clicking the chart picks that year
  label: string                    // accessible description
}

// Shares of each source, stacked to 100 %, year by year. Fossil fuels sit at
// the bottom so a shrinking base reads as a shrinking fossil share.
export function MixHistory({ rows, year, onYear, label }: Props) {
  const right = useNarrow() ? 8 : LABEL_WIDTH
  const last = rows[rows.length - 1]
  const present = SOURCE_ORDER.filter((k) => rows.some((r) => (r[k] ?? 0) > 0))

  // Labels at the right edge, beside each band's middle in the last year.
  const ends = present
    .map((k, i) => {
      const share = last[k] ?? 0
      const below = present.slice(0, i).reduce((sum, j) => sum + (last[j] ?? 0), 0)
      return { k, share, y: TOP + (1 - (below + share / 2) / 100) * PLOT }
    })
    .filter((e) => e.share >= LABEL_MIN)
  const ys = spreadLabels(ends.map((e) => e.y), 17, TOP + 6, TOP + PLOT - 6)

  const summary = `${label}, ${rows[0].year} to ${last.year}. In ${last.year}: ${present
    .filter((k) => (last[k] ?? 0) >= 1)
    .map((k) => `${SOURCE_LABEL[k]} ${pct(last[k] ?? 0)}`)
    .join(', ')}.`

  return (
    <figure className="chart" style={{ margin: 0, ['--chart-label-width' as string]: `${LABEL_WIDTH}px` }}>
      <div role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <AreaChart
            data={rows}
            margin={{ top: TOP, right, bottom: 0, left: 0 }}
            onClick={(state) => {
              const y = Number(state?.activeLabel)
              if (onYear && Number.isFinite(y)) onYear(y)
            }}
            style={{ cursor: onYear ? 'pointer' : undefined }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="year"
              type="number"
              domain={[rows[0].year, last.year]}
              ticks={yearTicks(rows[0].year, last.year)}
              height={AXIS}
              tickLine={false}
              tickMargin={8}
            />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} width={40} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} />
            {present.map((k) => (
              <Area
                key={k}
                dataKey={k}
                stackId="mix"
                type="linear"
                fill={SOURCE_COLOR[k]}
                fillOpacity={1}
                stroke="var(--paper)"
                strokeWidth={1}
                isAnimationActive={false}
                activeDot={false}
              />
            ))}
            {year != null && year >= rows[0].year && year <= last.year && (
              <ReferenceLine x={year} stroke="var(--ink)" strokeWidth={1.5} />
            )}
            <Tooltip
              cursor={{ stroke: 'var(--ink)', strokeWidth: 1, strokeDasharray: '3 3' }}
              isAnimationActive={false}
              content={({ active, label: y, payload }) => {
                if (!active || !payload?.length) return null
                const row = payload[0].payload as MixRow
                const shown = [...present].reverse().filter((k) => (row[k] ?? 0) > 0)
                return (
                  <Tip
                    year={Number(y)}
                    rows={shown.map((k) => ({ key: k, label: SOURCE_LABEL[k], color: SOURCE_COLOR[k], value: pct(row[k] ?? 0) }))}
                  />
                )
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
        <div className="chart-ends" aria-hidden="true">
          {ends.map((e, i) => (
            <span className="chart-end" key={e.k} style={{ top: ys[i] }}>
              {SOURCE_LABEL[e.k] === 'Bioenergy and other' ? 'Bio & other' : SOURCE_LABEL[e.k]} <b>{pct(e.share)}</b>
            </span>
          ))}
        </div>
      </div>
      <ul className="chart-key">
        {[...present].map((k) => (
          <li key={k}>
            <span className="chart-swatch" style={{ background: SOURCE_COLOR[k] }} />
            {SOURCE_LABEL[k]}
          </li>
        ))}
      </ul>
    </figure>
  )
}
