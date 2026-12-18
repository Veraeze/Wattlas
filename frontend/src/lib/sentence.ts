import type { Mix, SeriesResponse } from '../api/types'
import type { MixFamily, MixRow } from './history'
import { FOSSIL, foldParts, SOURCE_LABEL } from './sources'

// One plain sentence that says the most telling thing about a place's power.
export function electricitySentence(name: string, mix: Mix): string | null {
  if (mix.status !== 'ok' || mix.parts.length === 0) return null
  const parts = foldParts(mix.parts).sort((a, b) => b.share - a.share)
  const top = parts[0]
  const share = Math.round(top.share)
  const who = name === 'World' ? 'the world’s' : `${name}’s`
  const label = SOURCE_LABEL[top.key]
  if (share >= 95) return `Almost all of ${who} electricity comes from ${label.toLowerCase()}.`
  const verb = label.includes(' and ') ? 'generate' : 'generates'
  return `${label} ${verb} ${share}% of ${who} electricity.`
}

export const SINCE = 2015
export const WIND_SOLAR = ['electricity.wind.share', 'electricity.solar.share']

export const points = (s: SeriesResponse, id: string) => s.series.find((x) => x.indicator === id)?.points ?? []

// "Wind and solar made 17% of the world's electricity in 2025, up from 5% in 2015."
export function windSolarSentence(s: SeriesResponse): string | null {
  const sum = (year: number) => {
    const vals = WIND_SOLAR.map((id) => points(s, id).find((p) => p.year === year)?.value)
    return vals.every((v) => v != null) ? vals.reduce((a, b) => a! + b!, 0)! : null
  }
  const years = points(s, WIND_SOLAR[0]).map((p) => p.year)
  const last = years.filter((y) => sum(y) != null).pop()
  if (last == null) return null
  const now = sum(last)!
  const then = sum(SINCE)
  const place = s.entity.kind === 'world' ? 'the world’s' : `${s.entity.name}’s`
  const pct = (v: number) => (v < 1 ? 'less than 1%' : v < 10 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`)
  const head = `Wind and solar made ${pct(now)} of ${place} electricity in ${last}`
  if (then == null || last <= SINCE || pct(then) === pct(now)) return `${head}.`
  return `${head}, ${now >= then ? 'up' : 'down'} from ${pct(then)} in ${SINCE}.`
}

function fossilShare(row: MixRow): number {
  return [...FOSSIL].reduce((sum, k) => sum + (row[k] ?? 0), 0)
}

// "Fossil fuels made 62% of Nigeria's electricity in 2000 and 69% in 2025."
export function changeSentence(name: string, rows: MixRow[], family: MixFamily): string | null {
  if (rows.length < 2) return null
  const a = rows[0]
  const b = rows[rows.length - 1]
  const what = family === 'electricity' ? 'electricity' : 'energy'
  const from = Math.round(fossilShare(a))
  const to = Math.round(fossilShare(b))
  return `Fossil fuels made ${from}% of ${name}’s ${what} in ${a.year} and ${to}% in ${b.year}.`
}

