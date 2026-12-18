"""Runs the real build when the raw files are in data/raw (skipped otherwise)."""

import pandas as pd
import pytest

from pipeline.build import build
from pipeline.config import RAW_DIR, RAW_FILES

present = all((RAW_DIR / f.filename).exists() for f in RAW_FILES.values())
pytestmark = pytest.mark.skipif(not present, reason="raw files not downloaded")


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    out = tmp_path_factory.mktemp("processed")
    manifest = build(RAW_DIR, out, verify=True)
    obs = pd.read_parquet(out / "observations.parquet")
    entities = pd.read_parquet(out / "entities.parquet")
    return manifest, obs, entities


def value(obs, code, indicator, year):
    hit = obs[(obs.entity_code == code) & (obs.indicator_id == indicator) & (obs.year == year)]
    return float(hit["value"].iloc[0])


def test_all_checks_pass(built):
    manifest, _, _ = built
    assert all(c["status"] == "ok" for c in manifest["checks"]), manifest["checks"]


def test_counts(built):
    manifest, _, entities = built
    assert manifest["counts"]["countries"] == 221
    assert manifest["counts"]["countries_with_energy_mix"] == 79
    assert set(entities.loc[entities.kind == "continent", "name"]) == {
        "Africa", "Asia", "Europe", "North America", "South America", "Oceania"}


def test_known_values(built):
    _, obs, _ = built
    assert value(obs, "OWID_WRL", "energy.total", 2024) == pytest.approx(164494.1)
    assert value(obs, "NGA", "electricity.gas.share", 2025) == pytest.approx(68.68, abs=0.01)
    assert value(obs, "OWID_WRL", "capacity.solar", 2025) == pytest.approx(2391.47)


def test_processed_files_stay_small(built):
    manifest, _, _ = built
    total = sum(o["bytes"] for o in manifest["outputs"].values())
    assert total < 4 * 1024 * 1024
