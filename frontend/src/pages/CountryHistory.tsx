import { useState } from 'react'
import { api } from '../api/client'
import type { Entity } from '../api/types'
import { useApi } from '../api/useApi'
import { MixHistory } from '../charts/MixHistory'
import { TimeLines } from '../charts/TimeLines'
import { mixHistory, mixIndicators, widen, type MixFamily } from '../lib/history'
import { changeSentence } from '../lib/sentence'
import { SOURCE_COLOR } from '../lib/sources'

const PRODUCTION = ['production.oil', 'production.gas', 'production.coal']
const PRODUCTION_FROM = 1965 // the Energy Institute's series start; earlier years are sparse

interface Props {
  entity: Entity
  year: number | null
  onYear: (year: number) => void
}

export function History({ entity, year, onYear }: Props) {
  const [family, setFamily] = useState<MixFamily>('electricity')
  const indicators = [...mixIndicators('electricity'), ...(entity.has_energy_mix ? mixIndicators('energy') : []), ...PRODUCTION]
  const series = useApi(() => api.series(entity.code, indicators), `history ${entity.code}`)
  if (series.state !== 'ready') return <section className="country-history" aria-busy={series.state === 'loading'} />

  const rows = mixHistory(series.data, family)
  const production = series.data.series.filter((s) => PRODUCTION.includes(s.indicator))
  const produces = production.some((s) => s.points.some((p) => p.value > 0))
  const families: MixFamily[] = entity.has_energy_mix ? ['electricity', 'energy'] : ['electricity']
  const sentence = changeSentence(entity.name, rows, family)

  return (
    <section className="country-history">
      <div className="history-head">
        <h2>Over time</h2>
        {families.length > 1 && (
          <div className="atlas-switch" role="radiogroup" aria-label="Show">
            {families.map((f) => (
              <button key={f} type="button" role="radio" aria-checked={family === f} className={family === f ? 'switch is-on' : 'switch'} onClick={() => setFamily(f)}>
                {f === 'electricity' ? 'Electricity' : 'All energy'}
              </button>
            ))}
          </div>
        )}
      </div>
      {rows.length > 1 ? (
        <>
          {sentence && <p className="history-sentence">{sentence}</p>}
          <MixHistory rows={rows} year={year} onYear={onYear} label={`Share of ${entity.name}’s ${family === 'electricity' ? 'electricity' : 'energy'} by source`} />
          <p className="chart-note">Click a year to see its figures above.</p>
        </>
      ) : (
        <p className="history-missing">There aren’t enough complete years to chart {entity.name}’s mix.</p>
      )}

      {produces && (
        <div className="history-production">
          <h3>Oil, gas and coal production</h3>
          <TimeLines
            rows={widen(production.map((s) => ({ code: s.indicator, points: s.points.filter((p) => p.year >= PRODUCTION_FROM) })))}
            lines={[
              { key: 'production.oil', name: 'Oil', color: SOURCE_COLOR.oil },
              { key: 'production.gas', name: 'Gas', color: SOURCE_COLOR.gas },
              { key: 'production.coal', name: 'Coal', color: SOURCE_COLOR.coal },
            ].filter((l) => production.find((s) => s.indicator === l.key)?.points.some((p) => p.value > 0))}
            unit="TWh"
            year={year}
            height={260}
            label={`${entity.name}’s fossil fuel production in TWh`}
          />
        </div>
      )}
    </section>
  )
}
