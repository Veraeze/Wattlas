"""The API on the committed processed data: checks real answers end to end."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture(scope="module")
def real():
    return TestClient(create_app())


def test_nigeria(real):
    p = real.get("/api/entities/NGA/profile").json()
    assert p["energy_mix"]["status"] == "not_published"
    assert p["electricity_mix"]["status"] == "ok"
    gas = next(x for x in p["electricity_mix"]["parts"] if x["key"] == "gas")
    assert gas["share"] == pytest.approx(68.68, abs=0.01)


def test_map_opens_on_a_well_covered_year(real):
    body = real.get("/api/map").json()
    assert body["year"] == 2024 and body["countries_with_data"] > 190


def test_world_energy_mix_adds_up(real):
    m = real.get("/api/entities/OWID_WRL/profile?year=2024").json()["energy_mix"]
    assert m["status"] == "ok"
    assert sum(p["share"] for p in m["parts"]) == pytest.approx(100, abs=0.5)


def test_compare_three_african_countries(real):
    body = real.get("/api/compare?codes=NGA,GHA,KEN").json()
    assert all(e["electricity_mix"]["status"] == "ok" for e in body["entities"])


def test_world_outline_is_served_compressed(real):
    response = real.get("/api/geo/world", headers={"Accept-Encoding": "gzip"})
    assert response.headers["content-encoding"] == "gzip"
    assert len(response.json()["features"]) > 200


def test_meta_gives_the_map_year_range(real):
    indicators = {i["id"]: i for i in real.get("/api/meta").json()["indicators"]}
    low_carbon = indicators["electricity.low_carbon.share"]
    assert 1985 <= low_carbon["map_first_year"] < low_carbon["map_year"] == 2024
