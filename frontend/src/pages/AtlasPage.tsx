import { useState } from 'react'
import { api } from '../api/client'
import { useApi } from '../api/useApi'
import { Stat } from '../components/Stat'
import { YearRuler } from '../components/YearRuler'
import { formatWithUnit } from '../lib/format'
import { MAP_INDICATORS } from '../lib/mapIndicators'
import { navigate } from '../lib/router'
import { Legend } from '../map/Legend'
import { WorldMap } from '../map/WorldMap'
import './AtlasPage.css'
import { useTitle } from '../lib/title'

const WORLD_FIGURES = ['energy.total', 'electricity.low_carbon.share', 'emissions.electricity_intensity', 'context.population']

export function AtlasPage() {
  useTitle(null)
  const [indicatorId, setIndicatorId] = useState(MAP_INDICATORS[0].id)
  const [chosenYear, setChosenYear] = useState<number | null>(null)
  const indicator = MAP_INDICATORS.find((i) => i.id === indicatorId)!

  const meta = useApi(api.meta, 'meta')
  const outline = useApi(api.outline, 'outline')
  const info = meta.state === 'ready' ? meta.data.indicators.find((i) => i.id === indicatorId) : undefined
  const year = chosenYear ?? info?.map_year ?? null

  const map = useApi(() => api.map(indicatorId, year), `map ${indicatorId} ${year}`)
  const world = useApi(() => api.profile('OWID_WRL', year), `world ${year}`)

  const worldSeries = useApi(() => api.series('OWID_WRL', [indicatorId]), `world-series ${indicatorId}`)
  const pointValue =
    worldSeries.state === 'ready' && year ? worldSeries.data.series[0].points.find((p) => p.year === year)?.value : undefined
  const headlineValue = pointValue

  function pickIndicator(id: string) {
    setIndicatorId(id)
    const next = meta.state === 'ready' ? meta.data.indicators.find((i) => i.id === id) : undefined
    if (chosenYear && next?.map_first_year && chosenYear < next.map_first_year) setChosenYear(null)
    if (chosenYear && next?.latest_year && chosenYear > next.latest_year) setChosenYear(null)
  }

  return (
    <main id="main" tabIndex={-1} className="atlas page">
      <section className="atlas-head">
        <h1 className="atlas-headline">
          {headlineValue != null && year && info
            ? indicator.headline(formatWithUnit(headlineValue, info.unit), year)
            : '\u00a0'}
        </h1>
        <div className="atlas-switch" role="radiogroup" aria-label="Colour the map by">
          {MAP_INDICATORS.map((i) => (
            <button
              key={i.id}
              role="radio"
              aria-checked={i.id === indicatorId}
              className={i.id === indicatorId ? 'switch is-on' : 'switch'}
              onClick={() => pickIndicator(i.id)}
            >
              {i.name}
            </button>
          ))}
        </div>
      </section>

      <figure className={map.stale ? 'atlas-map is-loading' : 'atlas-map'}>
        {outline.state === 'ready' ? (
          <WorldMap
            outline={outline.data}
            data={map.state === 'ready' ? map.data : null}
            indicator={indicator}
            onSelect={(code) => navigate(`/country/${code}`)}
          />
        ) : (
          <div className="atlas-map-placeholder">{outline.state === 'error' ? outline.message : 'Drawing the map…'}</div>
        )}
        {info && (
          <figcaption className="atlas-legend">
            <Legend indicator={indicator} unit={info.unit} unitLabel={info.base ? `% ${info.base}` : `${info.label}, ${info.unit}`} />
          </figcaption>
        )}
      </figure>

      {info?.map_first_year && info.latest_year && year && (
        <YearRuler first={info.map_first_year} last={info.latest_year} value={year} onChange={(y) => setChosenYear(y)} />
      )}

      {map.state === 'ready' && (
        <p className="atlas-coverage">
          {map.data.countries_with_data} countries reported for {map.data.year}. Click any country to open it.
        </p>
      )}

      {world.state === 'ready' && (
        <section className="atlas-world" aria-label="The world in numbers">
          <h2>The world in {year}</h2>
          <div className="atlas-world-row">
            {WORLD_FIGURES.map((id) => {
              const f = [...world.data.headline].find((x) => x.indicator === id)
              return f ? <Stat key={id} figure={f} label={id === 'electricity.low_carbon.share' ? 'Low-carbon electricity' : undefined} /> : null
            })}
          </div>
        </section>
      )}
    </main>
  )
}
