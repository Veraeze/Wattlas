import { geoEqualEarth, geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { useMemo } from 'react'
import './LocatorMap.css'

type Outline = FeatureCollection<Geometry, { code: string | null; name: string | null }>

const SIZE = 360

// A small inset map: the country in ink, its neighbours in paper, the way an
// atlas page shows where you are.
export function LocatorMap({ outline, code }: { outline: Outline; code: string }) {
  const drawing = useMemo(() => {
    const target = outline.features.find((f) => f.properties.code === code)
    if (!target) return null
    const projection = geoEqualEarth()
    projection.fitExtent([[105, 105], [SIZE - 105, SIZE - 105]], target)
    // Very large countries would fill the frame edge to edge; tiny ones would
    // be a dot. Clamp the zoom so both read as a place on a map.
    const scale = Math.min(Math.max(projection.scale(), 260), 3000)
    projection.scale(scale)
    const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(target)
    const [tx, ty] = projection.translate()
    projection.translate([tx + SIZE / 2 - (x0 + x1) / 2, ty + SIZE / 2 - (y0 + y1) / 2])
    const path = geoPath(projection)
    // Small islands stay a speck even at the closest zoom: circle them.
    const [[a0, b0], [a1, b1]] = path.bounds(target)
    const tiny = Math.max(a1 - a0, b1 - b0) < 14
    return {
      tiny,
      others: outline.features.filter((f) => f !== target).map((f, i) => ({ key: i, d: path(f) ?? '' })),
      target: path(target) ?? '',
    }
  }, [outline, code])

  if (!drawing) return <div className="locator locator-empty">Too small to draw at this scale</div>
  return (
    <svg className="locator" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      <defs>
        <clipPath id="locator-clip">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 2} />
        </clipPath>
      </defs>
      <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 2} className="locator-sea" />
      <g clipPath="url(#locator-clip)">
        {drawing.others.map((o) => (
          <path key={o.key} d={o.d} className="locator-land" />
        ))}
        <path d={drawing.target} className="locator-target" />
        {drawing.tiny && <circle cx={SIZE / 2} cy={SIZE / 2} r={18} className="locator-marker" />}
      </g>
      <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 2} className="locator-ring" />
    </svg>
  )
}
