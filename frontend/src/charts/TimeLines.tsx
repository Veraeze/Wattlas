import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatWithUnit } from '../lib/format'
import { spreadLabels, type WideRow } from '../lib/history'
import { Tip } from './Tip'
import { niceScale, yearTicks } from './scale'
import './charts.css'
import { useNarrow } from './useNarrow'

export interface LineSpec {
  key: string
  name: string
  color: string
}

interface Props {
  rows: WideRow[]
  lines: LineSpec[]
  unit: string
  label: string                 // accessible description
  height?: number
  max?: number                  // fixed top (e.g. 100 for shares)
  year?: number | null
  labelWidth?: number
}

const TOP = 10
const AXIS = 28

// One line per place or per series, named at its right-hand end.
export function TimeLines({ rows, lines, unit, label, height = 320, max, year, labelWidth = 150 }: Props) {
  const right = useNarrow() ? 8 : labelWidth
  if (!rows.length) return null
  const values = rows.flatMap((r) => lines.map((l) => r[l.key])).filter((v): v is number => v != null)
  const { top, ticks } = max != null ? { top: max, ticks: niceScale(max).ticks } : niceScale(Math.max(...values))
  const plot = height - TOP - AXIS
  const first = rows[0].year
  const lastYear = rows[rows.length - 1].year

  const ends = lines.map((l) => {
    const lastRow = [...rows].reverse().find((r) => r[l.key] != null)
    const v = lastRow ? (lastRow[l.key] as number) : null
    return { ...l, v, at: lastRow?.year, y: v == null ? 0 : TOP + (1 - v / top) * plot }
  })
  const ys = spreadLabels(ends.map((e) => e.y), 18, TOP + 6, TOP + plot - 4)
  const fmt = (v: number) => formatWithUnit(v, unit)

  const summary = `${label}. ${ends
    .filter((e) => e.v != null)
    .map((e) => `${e.name}: ${fmt(e.v!)} in ${e.at}`)
    .join('; ')}.`

  return (
    <figure className="chart" style={{ margin: 0, ['--chart-label-width' as string]: `${labelWidth}px` }}>
      <div role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={rows} margin={{ top: TOP, right, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="year" type="number" domain={[first, lastYear]} ticks={yearTicks(first, lastYear)} height={AXIS} tickLine={false} tickMargin={8} />
            <YAxis
              domain={[0, top]}
              ticks={ticks}
              width={52}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => (unit === '%' ? `${v}%` : v.toLocaleString('en-GB'))}
            />
            {year != null && <ReferenceLine x={year} stroke="var(--ink-3)" strokeDasharray="3 3" />}
            {lines.map((l) => (
              <Line
                key={l.key}
                dataKey={l.key}
                stroke={l.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, stroke: 'var(--paper)', strokeWidth: 2 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
            <Tooltip
              cursor={{ stroke: 'var(--ink)', strokeWidth: 1, strokeDasharray: '3 3' }}
              isAnimationActive={false}
              content={({ active, label: y, payload }) => {
                if (!active || !payload?.length) return null
                const row = payload[0].payload as WideRow
                return (
                  <Tip
                    year={Number(y)}
                    rows={lines.map((l) => ({
                      key: l.key,
                      label: l.name,
                      color: l.color,
                      line: true,
                      value: row[l.key] == null ? 'No data' : fmt(row[l.key] as number),
                    }))}
                  />
                )
              }}
            />
          </LineChart>
        </ResponsiveContainer>
        <div className="chart-ends" aria-hidden="true">
          {ends.map((e, i) =>
            e.v == null ? null : (
              <span className="chart-end" key={e.key} style={{ top: ys[i] }}>
                <span className="chart-swatch is-line" style={{ background: e.color, alignSelf: 'center' }} />
                {e.name} <b>{fmt(e.v)}</b>
              </span>
            ),
          )}
        </div>
      </div>
      {lines.length > 1 && (
        <ul className="chart-key">
          {lines.map((l) => (
            <li key={l.key}>
              <span className="chart-swatch is-line" style={{ background: l.color }} />
              {l.name}
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}
