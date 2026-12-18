import type { CompareResponse, Entity, MapResponse, Meta, Profile, SeriesResponse } from './types'
import type { FeatureCollection, Geometry } from 'geojson'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Answers never change while the app is open (the dataset is fixed), so each
// URL is fetched once and shared by every component that asks for it.
const cache = new Map<string, Promise<unknown>>()

async function load<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json()
      message = body?.issues?.[0]?.message ?? message
    } catch {
      // not JSON: keep the generic message
    }
    throw new ApiError(response.status, message)
  }
  return (await response.json()) as T
}

export function get<T>(url: string): Promise<T> {
  let hit = cache.get(url)
  if (!hit) {
    hit = load<T>(url)
    hit.catch(() => cache.delete(url))
    cache.set(url, hit)
  }
  return hit as Promise<T>
}

export function clearCache(): void {
  cache.clear()
}

const q = (year?: number | null) => (year ? `?year=${year}` : '')

export const api = {
  meta: () => get<Meta>('/api/meta'),
  entities: () => get<Entity[]>('/api/entities'),
  outline: () => get<FeatureCollection<Geometry, { code: string | null; name: string | null }>>('/api/geo/world'),
  map: (indicator: string, year?: number | null) =>
    get<MapResponse>(`/api/map?indicator=${encodeURIComponent(indicator)}${year ? `&year=${year}` : ''}`),
  profile: (code: string, year?: number | null) => get<Profile>(`/api/entities/${code}/profile${q(year)}`),
  series: (code: string, indicators: string[]) =>
    get<SeriesResponse>(`/api/entities/${code}/series?indicators=${indicators.join(',')}`),
  compare: (codes: string[]) => get<CompareResponse>(`/api/compare?codes=${codes.join(',')}`),
}
