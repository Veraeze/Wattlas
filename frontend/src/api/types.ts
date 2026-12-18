// Shapes returned by the Wattlas API (backend/app/schemas.py).

export type Status = 'ok' | 'older_data' | 'no_data_for_year' | 'not_published'

export interface Figure {
  indicator: string
  label: string
  unit: string
  base: string | null
  value: number | null
  year: number | null
  status: Status
  latest_year: number | null
  source: string
}

export interface MixPart {
  key: string
  label: string
  share: number
  amount: number | null
}

export interface Mix {
  family: 'energy' | 'electricity'
  status: Status
  year: number | null
  latest_year: number | null
  total: Figure | null
  parts: MixPart[]
  source: string
}

export interface Entity {
  code: string
  name: string
  kind: 'world' | 'continent' | 'country'
  continent: string | null
  on_map: boolean
  has_energy_mix: boolean
}

export interface Profile {
  entity: Entity
  year: number | null
  headline: Figure[]
  energy_mix: Mix
  electricity_mix: Mix
  energy_groups: Figure[]
  electricity_groups: Figure[]
  production: Figure[]
  capacity: Figure[]
  emissions: Figure[]
}

export interface MapValue {
  code: string
  value: number | null
  year: number | null
  status: Status
  latest_year: number | null
}

export interface MapResponse {
  indicator: string
  label: string
  unit: string
  base: string | null
  source: string
  year: number
  min: number | null
  max: number | null
  countries_with_data: number
  values: MapValue[]
}

export interface Point {
  year: number
  value: number
}

export interface SeriesResponse {
  entity: Entity
  series: { indicator: string; label: string; unit: string; base: string | null; source: string; points: Point[] }[]
}

export interface Source {
  id: string
  name: string
  publisher: string
  url: string
  licence: string
}

export interface IndicatorMeta {
  id: string
  family: string
  label: string
  unit: string
  base: string | null
  source_id: string
  decimals: number
  latest_year: number | null
  map_year: number | null
  map_first_year: number | null
}

export interface Meta {
  app: string
  dataset_version: string
  sources: Source[]
  indicators: IndicatorMeta[]
  default_map_indicator: string
}

export interface CompareResponse {
  year: number | null
  entities: { entity: Entity; metrics: Figure[]; electricity_mix: Mix; energy_mix: Mix }[]
}
