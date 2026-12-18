"""API behaviour on the small fixture dataset (see tests/conftest.py)."""

import pytest


def get(client, url, status=200):
    response = client.get(url)
    assert response.status_code == status, response.text
    return response.json()


def by_id(figures):
    return {f["indicator"]: f for f in figures}


def test_health(client):
    assert get(client, "/api/health") == {"status": "ok"}


def test_meta_lists_indicators_with_years_and_sources(client):
    meta = get(client, "/api/meta")
    indicators = {i["id"]: i for i in meta["indicators"]}
    assert indicators["energy.total"]["latest_year"] == 2025
    assert indicators["electricity.solar.share"]["base"] == "of electricity generation"
    assert {s["id"] for s in meta["sources"]} >= {"ember", "energy_institute", "global_carbon_budget"}
    assert meta["default_map_indicator"] == "electricity.low_carbon.share"


def test_entities_world_first(client):
    entities = get(client, "/api/entities")
    assert entities[0]["code"] == "OWID_WRL"
    assert {e["code"] for e in entities} >= {"NOR", "NGA", "XKX", "OWID_AFR"}


class TestProfile:
    def test_latest_values_carry_their_own_years(self, client):
        p = get(client, "/api/entities/NGA/profile")
        head = by_id(p["headline"])
        assert head["energy.total"]["value"] == 530.0
        assert head["energy.total"]["year"] == 2024  # 2025 not reported
        assert head["electricity.generation"]["year"] == 2025
        assert by_id(p["production"])["production.oil"]["value"] == 917.5

    def test_no_silent_fallback_for_a_chosen_year(self, client):
        f = by_id(get(client, "/api/entities/NGA/profile?year=2025")["headline"])["energy.total"]
        assert f["status"] == "no_data_for_year"
        assert f["value"] is None and f["year"] == 2025 and f["latest_year"] == 2024

    def test_never_reported_is_not_published(self, client):
        f = by_id(get(client, "/api/entities/XKX/profile")["production"])["production.oil"]
        assert f["status"] == "not_published" and f["value"] is None

    def test_real_zero_is_a_value(self, client):
        s = get(client, "/api/entities/NGA/series?indicators=energy.nuclear.share")["series"][0]
        assert {p["value"] for p in s["points"]} == {0.0}

    def test_one_zero_share_is_not_a_mix(self, client):
        p = get(client, "/api/entities/NGA/profile")
        assert p["energy_mix"]["status"] == "not_published"
        assert by_id(p["energy_groups"])["energy.fossil.share"]["status"] == "not_published"

    def test_energy_mix_when_complete(self, client):
        m = get(client, "/api/entities/NOR/profile?year=2024")["energy_mix"]
        assert m["status"] == "ok" and m["year"] == 2024
        assert sum(p["share"] for p in m["parts"]) == pytest.approx(100)
        assert m["total"]["value"] == 500.0

    def test_energy_mix_for_a_missing_year(self, client):
        m = get(client, "/api/entities/NOR/profile?year=1990")["energy_mix"]
        assert m["status"] == "no_data_for_year" and m["latest_year"] == 2025 and m["parts"] == []

    def test_electricity_mix_shares_come_from_amounts(self, client):
        m = get(client, "/api/entities/NGA/profile")["electricity_mix"]
        gas = next(p for p in m["parts"] if p["key"] == "gas")
        assert m["status"] == "ok" and m["year"] == 2025
        assert gas["share"] == pytest.approx(100 * 29 / 45)

    def test_mix_that_does_not_add_up_is_withheld(self, client):
        m = get(client, "/api/entities/OWID_WRL/profile")["electricity_mix"]
        assert m["status"] == "not_published" and m["parts"] == []

    def test_codes_are_case_insensitive(self, client):
        assert get(client, "/api/entities/nga/profile")["entity"]["code"] == "NGA"

    def test_unknown_place(self, client):
        body = get(client, "/api/entities/ZZZ/profile", 404)
        assert body["status"] == "not_found" and body["issues"][0]["code"] == "UNKNOWN_ENTITY"

    def test_year_out_of_range(self, client):
        body = get(client, "/api/entities/NGA/profile?year=1800", 422)
        assert body["issues"][0]["field"] == "year"


def test_older_data_is_flagged(fixture_data_dir):
    from app.figures import figure
    from app.store import DataStore

    store = DataStore(fixture_data_dir)
    store.latest_year["energy.total"] = 2030
    assert figure(store, "NOR", "energy.total").status == "older_data"


class TestSeries:
    def test_points_in_range(self, client):
        s = get(client, "/api/entities/NOR/series?indicators=energy.total&from=2020&to=2024")["series"][0]
        assert s["points"] == [{"year": 2024, "value": 500.0}]
        assert s["unit"] == "TWh"

    def test_unpublished_indicator_has_no_points(self, client):
        s = get(client, "/api/entities/XKX/series?indicators=production.oil")["series"][0]
        assert s["points"] == []

    @pytest.mark.parametrize("query, code", [
        ("indicators=nope", "UNKNOWN_INDICATOR"),
        ("indicators=", "NO_INDICATORS"),
        ("indicators=energy.total&from=2025&to=2020", "INVALID_RANGE"),
        ("indicators=" + ",".join(f"energy.total{i}" for i in range(30)), "TOO_MANY_INDICATORS"),
    ])
    def test_refusals(self, client, query, code):
        body = get(client, f"/api/entities/NOR/series?{query}", 422)
        assert body["issues"][0]["code"] == code


class TestCompare:
    def test_up_to_three_places(self, client):
        body = get(client, "/api/compare?codes=NOR,NGA,XKX")
        assert [e["entity"]["code"] for e in body["entities"]] == ["NOR", "NGA", "XKX"]
        assert body["entities"][2]["energy_mix"]["status"] == "not_published"

    def test_duplicates_count_once(self, client):
        assert len(get(client, "/api/compare?codes=NOR,nor")["entities"]) == 1

    def test_four_is_too_many(self, client):
        assert get(client, "/api/compare?codes=NOR,NGA,XKX,OWID_WRL", 422)["issues"][0]["code"] == "TOO_MANY_ENTITIES"

    def test_unknown_place(self, client):
        get(client, "/api/compare?codes=NOR,ZZZ", 404)


class TestMap:
    def test_countries_only_with_status(self, client):
        body = get(client, "/api/map?indicator=energy.total&year=2025")
        values = {v["code"]: v for v in body["values"]}
        assert set(values) == {"NOR", "NGA", "XKX"}
        assert values["NGA"]["status"] == "no_data_for_year" and values["NGA"]["latest_year"] == 2024
        assert body["min"] == 30.0 and body["max"] == 500.0 and body["countries_with_data"] == 2

    def test_default_year_is_the_newest_well_covered_one(self, client):
        # 2025 has 2 of 3 countries (below 80 %), so the map opens on 2024.
        assert get(client, "/api/map?indicator=energy.total")["year"] == 2024

    def test_unknown_indicator(self, client):
        get(client, "/api/map?indicator=nope", 422)


def test_world_outline(client):
    response = client.get("/api/geo/world")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/geo+json"
    assert response.json()["type"] == "FeatureCollection"
