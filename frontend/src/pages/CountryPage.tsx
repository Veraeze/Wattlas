import { lazy, Suspense, useState } from 'react'
import { api } from '../api/client'
import type { Figure } from '../api/types'
import { useApi } from '../api/useApi'
import { Link } from '../components/Header'
import { MixStrip } from '../components/MixStrip'
import { Stat } from '../components/Stat'
import { productionHint } from '../lib/equivalents'
import { YearRuler } from '../components/YearRuler'
import { formatPeople } from '../lib/format'
import { electricitySentence } from '../lib/sentence'
import { LocatorMap } from '../map/LocatorMap'
import './CountryPage.css'
import { useTitle } from '../lib/title'

const History = lazy(() => import('./CountryHistory').then((m) => ({ default: m.History })))

const FIRST_YEAR = 1990

const LABELS: Record<string, string> = {
  'energy.per_capita': 'Energy per person',
  'electricity.per_capita': 'Electricity per person',
  'electricity.low_carbon.share': 'Low-carbon electricity',
  'emissions.electricity_intensity': 'Carbon intensity of electricity',
  'production.oil': 'Oil',
  'production.gas': 'Gas',
  'production.coal': 'Coal',
  'emissions.co2.coal': 'From coal',
  'emissions.co2.oil': 'From oil',
  'emissions.co2.gas': 'From gas',
  'emissions.co2.flaring': 'From gas flaring',
  'capacity.solar': 'Solar',
  'capacity.wind': 'Wind',
  'capacity.total': 'All sources',
}

const pick = (figures: Figure[], ids: string[]) =>
  ids.map((id) => figures.find((f) => f.indicator === id)).filter((f): f is Figure => Boolean(f))

export function CountryPage({ code }: { code: string }) {
  const [year, setYear] = useState<number | null>(null)
  const profile = useApi(() => api.profile(code, year), `profile ${code} ${year}`)
  const outline = useApi(api.outline, 'outline')
  const meta = useApi(api.meta, 'meta')
  useTitle(profile.state === 'ready' ? profile.data.entity.name : null)

  if (profile.state === 'loading') return <main id="main" tabIndex={-1} className="page country-page" aria-busy="true" />
  if (profile.state === 'error')
    return (
      <main id="main" tabIndex={-1} className="page country-page">
        <p className="country-error">{profile.message}</p>
        <Link to="/">Back to the atlas</Link>
      </main>
    )

  const p = profile.data
  const name = p.entity.name
  const lastYear = meta.state === 'ready' ? Math.max(...meta.data.indicators.map((i) => i.latest_year ?? 0)) : 2025
  const population = p.headline.find((f) => f.indicator === 'context.population')
  const sentence = electricitySentence(name, p.electricity_mix)
  const place = p.entity.kind === 'country' ? p.entity.continent : p.entity.kind === 'continent' ? 'Continent' : 'All countries'

  return (
    <main id="main" tabIndex={-1} className={profile.stale ? 'page country-page is-loading' : 'page country-page'}>
      <section className="country-head">
        <div className="country-title">
          <p className="country-place">
            {place}
            {population?.value != null && <> · {formatPeople(population.value)} people</>}
          </p>
          <h1>{name}</h1>
          {sentence && <p className="country-sentence">{sentence}</p>}
          <div className="country-stats">
            {pick(p.headline, ['energy.per_capita', 'electricity.per_capita', 'electricity.low_carbon.share', 'emissions.electricity_intensity']).map(
              (f) => (
                <Stat key={f.indicator} figure={f} label={LABELS[f.indicator]} />
              ),
            )}
          </div>
        </div>
        {p.entity.kind === 'country' && outline.state === 'ready' && (
          <div className="country-locator">
            <LocatorMap outline={outline.data} code={p.entity.code} />
          </div>
        )}
      </section>

      <div className="country-ruler">
        <YearRuler first={FIRST_YEAR} last={lastYear} value={year} onChange={setYear} allowLatest label="Year" />
      </div>

      <section className="country-mixes">
        <MixStrip
          title="Electricity"
          mix={p.electricity_mix}
          missingText={`${name} has no complete breakdown of its electricity by source.`}
        />
        <MixStrip
          title="All energy"
          mix={p.energy_mix}
          missingText={`The Energy Institute doesn’t publish a source breakdown of ${name}’s total energy. Electricity, above, shows where its power comes from.`}
        />
      </section>

      <Suspense fallback={<section className="country-history" aria-busy="true" />}>
        <History entity={p.entity} year={year} onYear={setYear} />
      </Suspense>

      <section className="country-panels">
        <div className="panel">
          <h2>Fossil fuel production</h2>
          <div className="panel-stats">
            {pick(p.production, ['production.oil', 'production.gas', 'production.coal']).map((f) => (
              <Stat key={f.indicator} figure={f} label={LABELS[f.indicator]} size="small" zeroText="None" hint={productionHint(f)} />
            ))}
          </div>
        </div>
        <div className="panel">
          <h2>CO₂ from fuels</h2>
          <div className="panel-stats">
            {pick(p.emissions, ['emissions.co2.coal', 'emissions.co2.oil', 'emissions.co2.gas', 'emissions.co2.flaring']).map((f) => (
              <Stat key={f.indicator} figure={f} label={LABELS[f.indicator]} size="small" zeroText="None" />
            ))}
          </div>
        </div>
        <div className="panel">
          <h2>Power capacity</h2>
          <div className="panel-stats">
            {pick(p.capacity, ['capacity.solar', 'capacity.wind', 'capacity.total']).map((f) => (
              <Stat key={f.indicator} figure={f} label={LABELS[f.indicator]} size="small" zeroText="None" />
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
