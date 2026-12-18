import { api } from '../api/client'
import type { Entity } from '../api/types'
import { useApi } from '../api/useApi'
import { TimeLines } from '../charts/TimeLines'
import { Link } from '../components/Header'
import { Search } from '../components/Search'
import { widen } from '../lib/history'
import { codesFrom, navigate, useLocation } from '../lib/router'
import { biggestShifts, type Shift } from '../lib/shifts'
import { points, SINCE, WIND_SOLAR, windSolarSentence } from '../lib/sentence'
import { SOURCE_COLOR } from '../lib/sources'
import './TransitionPage.css'
import { useTitle } from '../lib/title'

const WORLD = 'OWID_WRL'
const GROUPS = [
  { key: 'electricity.fossil.share', name: 'Fossil fuels', color: '#e44b5d' },
  { key: 'electricity.nuclear.share', name: 'Nuclear', color: '#987abd' },
  { key: 'electricity.renewables.share', name: 'Renewables', color: '#1d8538' },
]
const CAPACITY = [
  { key: 'capacity.solar', name: 'Solar', color: SOURCE_COLOR.solar },
  { key: 'capacity.wind', name: 'Wind', color: SOURCE_COLOR.wind },
]
const INDICATORS = [...GROUPS.map((g) => g.key), ...WIND_SOLAR, ...CAPACITY.map((c) => c.key)]

export function TransitionPage() {
  useTitle('Transition')
  const code = codesFrom(useLocation().search)[0] ?? WORLD
  const series = useApi(() => api.series(code, INDICATORS), `transition ${code}`)
  const meta = useApi(api.meta, 'meta')
  const mapYear = meta.state === 'ready' ? meta.data.indicators.find((i) => i.id === 'electricity.low_carbon.share')?.map_year ?? null : null

  if (series.state === 'loading') return <main id="main" tabIndex={-1} className="page transition-page" aria-busy="true" />
  if (series.state === 'error')
    return (
      <main id="main" tabIndex={-1} className="page transition-page">
        <p className="compare-error">{series.message}</p>
        <Link to="/transition">Back to the world</Link>
      </main>
    )

  const s = series.data
  const sentence = windSolarSentence(s)
  const groups = GROUPS.filter((g) => points(s, g.key).length)
  const capacity = CAPACITY.filter((c) => points(s, c.key).some((p) => p.value > 0))

  return (
    <main id="main" tabIndex={-1} className={series.stale ? 'page transition-page is-loading' : 'page transition-page'}>
      <section className="transition-head">
        <div className="transition-place">
          <span>{s.entity.name}</span>
          {code !== WORLD && (
            <button type="button" className="switch" onClick={() => navigate('/transition')}>
              Back to the world
            </button>
          )}
          <Search className="compare-add" label="Pick a place" exclude={[code]} onPick={(e: Entity) => navigate(`/transition?c=${e.code}`)} />
        </div>
        <h1>{sentence ?? `${s.entity.name} has no electricity data to chart.`}</h1>
      </section>

      {groups.length > 0 && (
        <section className="transition-block">
          <h2>Where electricity comes from</h2>
          <TimeLines
            rows={widen(groups.map((g) => ({ code: g.key, points: points(s, g.key) })))}
            lines={groups.map((g) => ({ key: g.key, name: g.name, color: g.color }))}
            unit="%"
            max={100}
            label={`Share of ${s.entity.name}’s electricity from fossil fuels, nuclear and renewables`}
          />
        </section>
      )}

      {capacity.length > 0 && (
        <section className="transition-block">
          <h2>Solar and wind capacity</h2>
          <TimeLines
            rows={widen(capacity.map((c) => ({ code: c.key, points: points(s, c.key) })))}
            lines={capacity}
            unit="GW"
            label={`${s.entity.name}’s installed solar and wind capacity in gigawatts`}
            height={280}
          />
          <p className="chart-note">Installed capacity, from Ember. Capacity is what could run at full power, not what was generated.</p>
        </section>
      )}

      {code === WORLD && mapYear && <Shifts year={mapYear} />}
    </main>
  )
}

function Shifts({ year }: { year: number }) {
  const data = useApi(
    () =>
      Promise.all([
        api.map('electricity.low_carbon.share', SINCE),
        api.map('electricity.low_carbon.share', year),
        api.map('electricity.generation', year),
        api.entities(),
      ]),
    `shifts ${year}`,
  )
  if (data.state !== 'ready') return null
  const [before, after, generation, entities] = data.data
  const names = new Map(entities.map((e) => [e.code, e.name]))
  const shifts = biggestShifts(before, after, generation)
  return (
    <section className="transition-block">
      <h2>
        Biggest shifts to low-carbon power, {SINCE}–{year}
      </h2>
      <ol className="shifts" aria-label={`Countries whose low-carbon share of electricity rose most from ${SINCE} to ${year}`}>
        {shifts.map((x) => (
          <ShiftRow key={x.code} shift={x} name={names.get(x.code) ?? x.code} />
        ))}
      </ol>
      <p className="chart-note">Countries generating at least 10 TWh a year. Hollow dot: {SINCE}. Solid dot: {year}.</p>
    </section>
  )
}

function ShiftRow({ shift, name }: { shift: Shift; name: string }) {
  return (
    <li className="shift">
      <Link to={`/country/${shift.code}`} className="shift-name">
        {name}
      </Link>
      <span className="shift-track" aria-hidden="true">
        <span className="shift-bar" style={{ left: `${shift.from}%`, width: `${shift.to - shift.from}%` }} />
        <span className="shift-dot is-from" style={{ left: `${shift.from}%` }} />
        <span className="shift-dot is-to" style={{ left: `${shift.to}%` }} />
      </span>
      <span className="shift-values">
        {Math.round(shift.from)}% → <b>{Math.round(shift.to)}%</b>
      </span>
    </li>
  )
}
