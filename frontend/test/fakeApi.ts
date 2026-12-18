// Serves recorded API answers (test/fixtures, captured from the real backend)
// in place of fetch, and records which URLs the app asked for.
import { vi } from 'vitest'
import entities from './fixtures/entities.json'
import mapLowCarbon from './fixtures/map-lowcarbon-2024.json'
import mapOil from './fixtures/map-oil-2024.json'
import meta from './fixtures/meta.json'
import outline from './fixtures/outline-small.json'
import missing from './fixtures/profile-missing.json'
import nga2010 from './fixtures/profile-NGA-2010.json'
import nga from './fixtures/profile-NGA.json'
import nor from './fixtures/profile-NOR.json'
import world from './fixtures/profile-world-2024.json'
import seriesLowCarbon from './fixtures/series-world-lowcarbon.json'
import seriesOil from './fixtures/series-world-oil.json'
import compareTrio from './fixtures/compare-NGA-GHA-ZAF.json'
import mapGeneration from './fixtures/map-generation-2024.json'
import mapLowCarbon2015 from './fixtures/map-lowcarbon-2015.json'
import ghaCompare from './fixtures/series-GHA-compare.json'
import ngaCompare from './fixtures/series-NGA-compare.json'
import ngaHistory from './fixtures/series-NGA-history.json'
import zafCompare from './fixtures/series-ZAF-compare.json'
import worldTransition from './fixtures/series-world-transition.json'

const ROUTES: [RegExp, unknown, number?][] = [
  [/^\/api\/meta$/, meta],
  [/^\/api\/entities$/, entities],
  [/^\/api\/geo\/world$/, outline],
  [/^\/api\/map\?indicator=electricity\.low_carbon\.share&year=2015/, mapLowCarbon2015],
  [/^\/api\/map\?indicator=electricity\.low_carbon\.share/, mapLowCarbon],
  [/^\/api\/map\?indicator=electricity\.generation/, mapGeneration],
  [/^\/api\/compare\?codes=NGA,GHA,ZAF$/, compareTrio],
  [/^\/api\/entities\/OWID_WRL\/series\?indicators=electricity\.fossil\.share/, worldTransition],
  [/^\/api\/entities\/NGA\/series\?indicators=electricity\.coal\.share/, ngaHistory],
  [/^\/api\/entities\/NGA\/series\?indicators=electricity\.low_carbon\.share/, ngaCompare],
  [/^\/api\/entities\/GHA\/series\?indicators=electricity\.low_carbon\.share/, ghaCompare],
  [/^\/api\/entities\/ZAF\/series\?indicators=electricity\.low_carbon\.share/, zafCompare],
  [/^\/api\/map\?indicator=production\.oil/, mapOil],
  [/^\/api\/entities\/OWID_WRL\/profile/, world],
  [/^\/api\/entities\/OWID_WRL\/series\?indicators=electricity\.low_carbon\.share/, seriesLowCarbon],
  [/^\/api\/entities\/OWID_WRL\/series\?indicators=production\.oil/, seriesOil],
  [/^\/api\/entities\/NGA\/profile\?year=2010$/, nga2010],
  [/^\/api\/entities\/NGA\/profile/, nga],
  [/^\/api\/entities\/NOR\/profile/, nor],
  [/^\/api\/entities\/ZZZ\/profile/, missing, 404],
]

export function fakeApi() {
  const calls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    calls.push(url)
    const hit = ROUTES.find(([pattern]) => pattern.test(url))
    if (!hit) return new Response(JSON.stringify({ status: 'not_found', issues: [] }), { status: 404 })
    return new Response(JSON.stringify(hit[1]), { status: hit[2] ?? 200 })
  }))
  return calls
}
