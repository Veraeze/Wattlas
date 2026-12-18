// The hover card shared by every time chart: the year, then one row per series.
export interface TipRow {
  key: string
  label: string
  color: string
  value: string
  line?: boolean
}

export function Tip({ year, rows }: { year: number; rows: TipRow[] }) {
  return (
    <div className="chart-tip">
      <div className="chart-tip-year">{year}</div>
      {rows.map((r) => (
        <div className="chart-tip-row" key={r.key}>
          <span className={r.line ? 'chart-swatch is-line' : 'chart-swatch'} style={{ background: r.color }} />
          <span>{r.label}</span>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  )
}
