import json

import pandas as pd
import pytest

from pipeline.build import BuildFailed, build

from ..conftest import energy_frame

OUTPUTS = ["entities.parquet", "indicators.parquet", "sources.parquet", "observations.parquet",
           "world.geojson", "manifest.json"]


def test_build_writes_every_output(raw_dir, tmp_path):
    out = tmp_path / "out"
    manifest = build(raw_dir, out, verify=False)
    assert all((out / name).exists() for name in OUTPUTS)
    assert manifest["counts"]["countries"] == 3  # Norway, Nigeria, Kosovo
    assert json.loads((out / "manifest.json").read_text())["app"] == "wattlas"


def test_energy_mix_flag(raw_dir, tmp_path):
    build(raw_dir, tmp_path / "out", verify=False)
    entities = pd.read_parquet(tmp_path / "out" / "entities.parquet").set_index("code")
    assert entities.loc["NOR", "has_energy_mix"]
    assert not entities.loc["NGA", "has_energy_mix"]  # a nuclear zero alone is not a mix


def test_co2_for_places_outside_the_energy_file_is_dropped(raw_dir, tmp_path):
    build(raw_dir, tmp_path / "out", verify=False)
    obs = pd.read_parquet(tmp_path / "out" / "observations.parquet")
    assert "MCO" not in set(obs.entity_code)


def test_rebuilding_gives_identical_files(raw_dir, tmp_path):
    first = build(raw_dir, tmp_path / "a", verify=False)
    second = build(raw_dir, tmp_path / "b", verify=False)
    assert first["outputs"] == second["outputs"]


def test_build_stops_on_bad_data(raw_dir, tmp_path):
    frame = energy_frame()
    frame.loc[frame.country == "Norway", "total_energy_twh"] = -5.0
    frame.to_csv(raw_dir / "owid_energy.csv", index=False)
    with pytest.raises(BuildFailed, match="negative"):
        build(raw_dir, tmp_path / "out", verify=False)
