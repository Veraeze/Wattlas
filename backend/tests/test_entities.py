import pandas as pd

from pipeline.entities import add_codes, build_entities, code_for


def test_codes():
    assert code_for("Norway", "NOR") == "NOR"
    assert code_for("World", None) == "OWID_WRL"
    assert code_for("Africa", None) == "OWID_AFR"
    assert code_for("Kosovo", None) == "XKX"
    assert code_for("Africa (EI)", None) is None
    assert code_for("USSR", None) is None
    assert code_for("Something", "OWID_XYZ") is None


def test_add_codes_drops_places_we_do_not_show():
    frame = pd.DataFrame({"country": ["World", "Europe (EI)", "Norway"], "iso_code": [None, None, "NOR"]})
    assert add_codes(frame)["entity_code"].tolist() == ["OWID_WRL", "NOR"]


def test_entities_are_world_then_continents_then_countries():
    coded = add_codes(pd.DataFrame({"country": ["Norway", "Africa", "World", "Kosovo"],
                                    "iso_code": ["NOR", None, None, None]}))
    table = build_entities(coded, {"NOR": "Europe"})
    assert table["code"].tolist() == ["OWID_WRL", "OWID_AFR", "XKX", "NOR"]
    norway = table.set_index("code").loc["NOR"]
    assert norway["continent"] == "Europe" and bool(norway["on_map"])
    assert not table.set_index("code").loc["XKX", "on_map"]
