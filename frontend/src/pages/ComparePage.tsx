import { useState } from 'react'
import { api } from '../api/client'
import type { Entity, Figure, SeriesResponse } from '../api/types'
import { useApi } from '../api/useApi'
import { TimeLines } from '../charts/TimeLines'
import { Link } from '../components/Header'
import { MixStrip } from '../components/MixStrip'
import { Search } from '../components/Search'
import { useSources } from '../lib/meta'
import { formatWithUnit } from '../lib/format'
import { widen } from '../lib/history'
import { PLACE_COLORS, SUGGESTIONS } from '../lib/places'
import { codesFrom, navigate, useLocation } from '../lib/router'
import './ComparePage.css'
import { useTitle } from '../lib/title'

const MAX = 3
const FROM = 1990

const METRICS = [
  { id: 'electricity.low_carbon.share', name: 'Low-carbon power', unit: '%', max: 100 },
  { id: 'electricity.fossil.share', name: 'Fossil power', unit: '%', max: 100 },
  { id: 'energy.per_capita', name: 'Energy per person', unit: 'kWh' },
  { id: 'electricity.per_capita', name: 'Electricity per person', unit: 'kWh' },
  { id: 'emissions.electricity_intensity', name: 'Carbon intensity', unit: 'gCO₂e/kWh' },
]

const TABLE_LABELS: Record<string, string> = {
  'electricity.low_carbon.share': 'Low-carbon electricity',
  'electricity.fossil.share': 'Fossil electricity',
  'energy.renewables.share': 'Renewable energy',
  'energy.fossil.share': 'Fossil energy',
  'energy.per_capita': 'Energy per person',
  'electricity.per_capita': 'Electricity per person',
  'emissions.electricity_intensity': 'Carbon intensity of electricity',
}

function setCodes(codes: string[]) {
  navigate(codes.length ? `/compare?c=${codes.join(',')}` : '/compare', { replace: true })
}

export function ComparePage() {
  useTitle('Compare')
  const asked = codesFrom(useLocation().search).slice(0, MAX)
  const all = useApi(api.entities, 'entities')
  // Codes typed into the address that match no place are named and skipped.
  const known = all.state === 'ready' ? new Set(all.data.map((e) => e.code)) : null
  const codes = known ? asked.filter((c) => known.has(c)) : []
  const unknown = known ? asked.filter((c) => !known.has(c)) : []
  const [metric, setMetric] = useState(METRICS[0].id)
  const key = codes.join(',')
  const compare = useApi(() => (codes.length ? api.compare(codes) : Promise.resolve(null)), `compare ${key}`)
  const series = useApi(
    () => Promise.all(codes.map((c) => api.series(c, METRICS.map((m) => m.id)))),
    `compare-series ${key}`,
  )

  const entities: Entity[] = compare.state === 'ready' && compare.data ? compare.data.entities.map((e) => e.entity) : []
  const m = METRICS.find((x) => x.id === metric)!

  return (
    <main id="main" tabIndex={-1} className="page compare-page">
      <section className="compare-head">
        <h1>Compare</h1>
        <div className="compare-picks">
          {entities.map((e, i) => (
            <span className="compare-chip" key={e.code}>
              <span className="chart-swatch is-line" style={{ background: PLACE_COLORS[i] }} />
              <Link to={`/country/${e.code}`}>{e.name}</Link>
              <button type="button" aria-label={`Remove ${e.name}`} onClick={() => setCodes(codes.filter((c) => c !== e.code))}>
                ×
              </button>
            </span>
          ))}
          {codes.length < MAX && (
            <Search
              className="compare-add"
              label={codes.length ? 'Add a country' : 'Choose a country'}
              exclude={codes}
              onPick={(e) => setCodes([...codes, e.code])}
            />
          )}
        </div>
        {unknown.length > 0 && <p className="compare-error">No place with code {unknown.join(' or ')}.</p>}
        {compare.state === 'error' && <p className="compare-error">{compare.message}</p>}
      </section>

      {!known ? null : codes.length === 0 ? (
        <section className="compare-empty">
          <p>Pick up to three places, or start with one of these:</p>
          <div className="compare-suggestions">
            {SUGGESTIONS.map((s) => (
              <button type="button" className="switch" key={s.label} onClick={() => setCodes(s.codes)}>
                {s.label}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="compare-chart">
            <div className="atlas-switch" role="radiogroup" aria-label="Measure">
              {METRICS.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={metric === x.id} className={metric === x.id ? 'switch is-on' : 'switch'} onClick={() => setMetric(x.id)}>
                  {x.name}
                </button>
              ))}
            </div>
            {series.state === 'ready' && entities.length > 0 && (
              <CompareChart series={series.data} entities={entities} metric={m} />
            )}
          </section>

          {compare.state === 'ready' && compare.data && (
            <>
              <section className="compare-mixes">
                <h2>Electricity mix</h2>
                {compare.data.entities.map((e) => (
                  <MixStrip
                    key={e.entity.code}
                    title={e.entity.name}
                    mix={e.electricity_mix}
                    missingText={`${e.entity.name} has no complete breakdown of its electricity by source.`}
                  />
                ))}
              </section>
              <CompareTable rows={compare.data.entities} />
            </>
          )}
        </>
      )}
    </main>
  )
}

function CompareChart({ series, entities, metric }: { series: SeriesResponse[]; entities: Entity[]; metric: (typeof METRICS)[number] }) {
  const lines = entities.map((e, i) => ({ key: e.code, name: e.name, color: PLACE_COLORS[i] }))
  const rows = widen(
    series.map((s) => ({
      code: s.entity.code,
      points: (s.series.find((x) => x.indicator === metric.id)?.points ?? []).filter((p) => p.year >= FROM),
    })),
  )
  const missing = series.filter((s) => !s.series.find((x) => x.indicator === metric.id)?.points.length).map((s) => s.entity.name)
  return (
    <>
      {rows.length > 0 && (
        <TimeLines rows={rows} lines={lines} unit={metric.unit} max={metric.max} label={`${metric.name} since ${FROM}`} height={360} labelWidth={190} />
      )}
      {missing.length > 0 && <p className="chart-note">No {metric.name.toLowerCase()} data for {missing.join(' or ')}.</p>}
    </>
  )
}

function CompareTable({ rows }: { rows: { entity: Entity; metrics: Figure[] }[] }) {
  const sources = useSources()
  const ids = rows[0]?.metrics.map((m) => m.indicator) ?? []
  return (
    <section className="compare-table-wrap">
      <h2>Side by side</h2>
      <table className="compare-table">
        <thead>
          <tr>
            <th scope="col" />
            {rows.map((r) => (
              <th scope="col" key={r.entity.code}>
                {r.entity.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => (
            <tr key={id}>
              <th scope="row">{TABLE_LABELS[id] ?? id}</th>
              {rows.map((r) => {
                const f = r.metrics.find((x) => x.indicator === id)!
                const ok = f.value != null && (f.status === 'ok' || f.status === 'older_data')
                return (
                  <td key={r.entity.code}>
                    {ok ? <span className="compare-value">{formatWithUnit(f.value!, f.unit)}</span> : <span className="compare-missing">Not reported</span>}
                    {ok && (
                      <span className="compare-note">
                        {f.year} · {sources[f.source]?.publisher ?? f.source}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
