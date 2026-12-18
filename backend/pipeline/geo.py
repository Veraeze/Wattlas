"""The world map outline: Natural Earth countries, keyed by the same codes as the data.

The output is a small GeoJSON file the frontend draws with d3-geo. Shapes are
simplified and coordinates rounded, which takes the 3 MB source down to a few
hundred kilobytes without visible loss at screen size.
"""

import json
from pathlib import Path

from shapely import set_precision
from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

# Natural Earth codes that differ from the ones in the energy data.
# ISO_A3_EH already fixes France and Norway; these are the remaining cases.
CODE_FIXES = {
    "KOS": "XKX",   # Kosovo
    "SOL": "SOM",   # Somaliland, shown as part of Somalia as in OWID's own maps
    "CYN": "CYP",   # Northern Cyprus, shown as part of Cyprus
}
DROP = {"ATA"}       # Antarctica: no energy data and a lot of map area


def _code(props: dict) -> str | None:
    adm = props.get("ADM0_A3")
    if adm in CODE_FIXES:
        return CODE_FIXES[adm]
    iso = props.get("ISO_A3_EH")
    if isinstance(iso, str) and len(iso) == 3 and iso != "-99":
        return iso
    return None


def _round(coords, decimals: int):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], decimals), round(coords[1], decimals)]
    return [_round(c, decimals) for c in coords]


def build_outline(source: Path, simplify: float, decimals: int) -> tuple[dict, dict[str, str]]:
    """Returns the simplified GeoJSON and a code -> continent lookup."""
    features = json.loads(source.read_text(encoding="utf-8"))["features"]
    parts: dict[str, list] = {}
    names: dict[str, str] = {}
    continents: dict[str, str] = {}
    unassigned = []
    for feature in features:
        props = feature["properties"]
        code = _code(props)
        geom = shape(feature["geometry"])
        if code in DROP:
            continue
        if code is None:
            unassigned.append(geom)
            continue
        parts.setdefault(code, []).append(geom)
        # The main part names the shape; overseas pieces only add geometry.
        if props.get("ADM0_A3") == code or code not in names:
            names[code] = props["NAME"]
            continents[code] = props["CONTINENT"]

    out = []
    for code in sorted(parts):
        geom = _prepare(unary_union(parts[code]), simplify, decimals)
        if geom is None:  # too small to draw at world scale; still reachable by search
            continents.pop(code, None)
            continue
        out.append({"type": "Feature", "id": code,
                    "properties": {"code": code, "name": names[code]},
                    "geometry": _geojson(geom, decimals)})
    for i, raw in enumerate(unassigned):
        geom = _prepare(raw, simplify, decimals)
        if geom is not None:
            out.append({"type": "Feature", "id": f"none-{i}", "properties": {"code": None, "name": None},
                         "geometry": _geojson(geom, decimals)})
    return {"type": "FeatureCollection", "features": out}, continents


def _clockwise(geom):
    """d3-geo draws on a sphere and expects outer rings clockwise; the other way
    round it fills the whole globe except the country."""
    if isinstance(geom, Polygon):
        return orient(geom, sign=-1.0)
    if isinstance(geom, MultiPolygon):
        return MultiPolygon([orient(p, sign=-1.0) for p in geom.geoms])
    return geom


def _prepare(geom, simplify: float, decimals: int):
    """Simplify, then snap to a grid so rounding cannot twist small rings, keep
    only polygons, and fix the winding. None when nothing is left to draw."""
    geom = set_precision(geom.simplify(simplify, preserve_topology=True), grid_size=10 ** -decimals)
    if geom.geom_type == "GeometryCollection":
        polys = [g for g in geom.geoms if isinstance(g, (Polygon, MultiPolygon))]
        geom = unary_union(polys) if polys else Polygon()
    if geom.is_empty:
        return None
    return _clockwise(geom)


def _geojson(geom, decimals: int) -> dict:
    g = mapping(geom)
    return {"type": g["type"], "coordinates": _round(_listify(g["coordinates"]), decimals)}


def _listify(value):
    if isinstance(value, (list, tuple)) and value and isinstance(value[0], (int, float)):
        return list(value)
    return [_listify(v) for v in value]
