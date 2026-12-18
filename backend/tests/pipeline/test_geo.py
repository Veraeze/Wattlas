import json

from shapely.geometry import shape

from pipeline.geo import build_outline

from ..conftest import outline_dict


def _outline(tmp_path):
    path = tmp_path / "ne.geojson"
    path.write_text(json.dumps(outline_dict()))
    return build_outline(path, simplify=0.05, decimals=2)


def test_codes_match_the_data(tmp_path):
    outline, continents = _outline(tmp_path)
    codes = {f["properties"]["code"] for f in outline["features"]}
    assert {"NOR", "NGA", "XKX", "SOM"} <= codes
    assert "ATA" not in codes
    assert continents["NGA"] == "Africa"


def test_somaliland_is_drawn_as_part_of_somalia(tmp_path):
    outline, _ = _outline(tmp_path)
    somalia = [f for f in outline["features"] if f["properties"]["code"] == "SOM"]
    assert len(somalia) == 1
    assert shape(somalia[0]["geometry"]).area == 32.0


def test_unassigned_shapes_are_kept_without_a_code(tmp_path):
    outline, _ = _outline(tmp_path)
    assert sum(1 for f in outline["features"] if f["properties"]["code"] is None) == 1


def test_shapes_too_small_to_draw_are_left_off_the_map(tmp_path):
    outline, continents = _outline(tmp_path)
    assert "TUV" not in {f["properties"]["code"] for f in outline["features"]}
    assert "TUV" not in continents


def test_outer_rings_run_clockwise_for_d3(tmp_path):
    outline, _ = _outline(tmp_path)
    for f in outline["features"]:
        geom = shape(f["geometry"])
        polys = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
        assert all(not p.exterior.is_ccw for p in polys)
