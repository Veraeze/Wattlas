import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { useMemo, useRef, useState } from 'react'
import type { MapResponse, MapValue } from '../api/types'
import { productionHint } from '../lib/equivalents'
import { formatWithUnit } from '../lib/format'
import { colorFor, type MapIndicator } from '../lib/mapIndicators'
import './WorldMap.css'

type Outline = FeatureCollection<Geometry, { code: string | null; name: string | null }>

const WIDTH = 960
const HEIGHT = 470

interface Props {
  outline: Outline
  data: MapResponse | null
  indicator: MapIndicator
  onSelect: (code: string) => void
}

// Equal Earth keeps every country at its true relative size, so Africa is not
// shrunk next to Europe the way web maps shrink it.
export function WorldMap({ outline, data, indicator, onSelect }: Props) {
  const { paths, sphere, graticule } = useMemo(() => {
    const projection = geoEqualEarth().fitExtent([[4, 4], [WIDTH - 4, HEIGHT - 4]], { type: 'Sphere' })
    const path = geoPath(projection)
    return {
      sphere: path({ type: 'Sphere' }) ?? '',
      graticule: path(geoGraticule10()) ?? '',
      paths: outline.features.map((f: Feature<Geometry, { code: string | null; name: string | null }>, i) => ({
        key: f.properties.code ?? `none-${i}`,
        code: f.properties.code,
        name: f.properties.name,
        d: path(f) ?? '',
      })),
    }
  }, [outline])

  const values = useMemo(() => new Map((data?.values ?? []).map((v) => [v.code, v])), [data])
  const [hover, setHover] = useState<{ code: string; name: string; x: number; y: number; width: number } | null>(null)
  const frame = useRef<HTMLDivElement>(null)

  function place(event: React.MouseEvent, code: string, name: string) {
    const box = frame.current?.getBoundingClientRect()
    if (!box) return
    setHover({ code, name, x: event.clientX - box.left, y: event.clientY - box.top, width: box.width })
  }

  const hovered = hover ? values.get(hover.code) : undefined
  return (
    <div className="world-map" ref={frame} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`World map of ${indicator.name.toLowerCase()}`}>
        <defs>
          <pattern id="no-data" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill="var(--land-empty)" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="var(--ink-4)" strokeWidth="1" />
          </pattern>
          <clipPath id="sphere-clip">
            <path d={sphere} />
          </clipPath>
        </defs>
        <path d={sphere} className="map-sphere" />
        <path d={graticule} className="map-graticule" clipPath="url(#sphere-clip)" />
        <g className="map-countries">
          {paths.map((p) => {
            const v = p.code ? values.get(p.code) : undefined
            const fill = v ? colorFor(v.value, indicator) : null
            const interactive = Boolean(p.code && p.name)
            return (
              <path
                key={p.key}
                d={p.d}
                fill={fill ?? 'url(#no-data)'}
                className={hover?.code === p.code ? 'country is-hover' : 'country'}
                onMouseMove={interactive ? (e) => place(e, p.code!, p.name!) : undefined}
                onClick={interactive ? () => onSelect(p.code!) : undefined}
              />
            )
          })}
        </g>
        {hover && (
          <path d={paths.find((p) => p.code === hover.code)?.d} className="country-outline" pointerEvents="none" />
        )}
      </svg>
      {hover && data && (
        <Tooltip x={hover.x} y={hover.y} name={hover.name} value={hovered} unit={data.unit} indicator={indicator.id} width={hover.width} />
      )}
    </div>
  )
}

function Tooltip({ x, y, name, value, unit, indicator, width }: { x: number; y: number; name: string; value?: MapValue; unit: string; indicator: string; width: number }) {
  let line: string
  if (!value || value.status === 'not_published') line = 'Not reported'
  else if (value.status === 'no_data_for_year') line = `No data for ${value.year} · latest ${value.latest_year}`
  else line = formatWithUnit(value.value ?? 0, unit)
  const hint = value ? productionHint({ indicator, value: value.value, status: value.status }) : null
  const flip = x > width - 220
  return (
    <div className="map-tip" style={{ left: flip ? x - 16 : x + 16, top: y + 16, transform: flip ? 'translateX(-100%)' : undefined }}>
      <strong>{name}</strong>
      <span className={value?.value == null ? 'map-tip-missing' : 'map-tip-value'}>{line}</span>
      {hint && <span className="map-tip-hint">{hint}</span>}
      {value?.value != null && <span className="map-tip-year">{value.year}</span>}
    </div>
  )
}
