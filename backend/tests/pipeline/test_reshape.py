import pandas as pd

from pipeline import reshape
from pipeline.raw import read_csv


def _value(long, code, indicator, year):
    hit = long[(long.entity_code == code) & (long.indicator_id == indicator) & (long.year == year)]
    return None if hit.empty else float(hit["value"].iloc[0])


def test_blank_stays_missing_and_zero_stays_zero(raw_dir):
    long = reshape.owid_energy_long(read_csv(raw_dir, "owid_energy", verify=False))
    assert _value(long, "NGA", "energy.total", 2024) == 530.0
    assert _value(long, "NGA", "energy.total", 2025) is None
    assert _value(long, "NGA", "energy.nuclear.share", 2024) == 0.0
    assert _value(long, "NGA", "energy.oil.share", 2024) is None


def test_years_before_the_family_start_are_dropped(raw_dir):
    long = reshape.owid_energy_long(read_csv(raw_dir, "owid_energy", verify=False))
    assert _value(long, "NOR", "energy.total", 1960) is None
    assert _value(long, "NGA", "production.oil", 1960) == 917.5


def test_signed_values_survive(raw_dir):
    long = reshape.owid_energy_long(read_csv(raw_dir, "owid_energy", verify=False))
    assert _value(long, "NOR", "electricity.net_imports", 2024) == -10.0


def test_ember_keeps_countries_and_world_only(raw_dir):
    long = reshape.ember_capacity_long(read_csv(raw_dir, "ember_yearly", verify=False))
    assert set(long.entity_code) == {"NGA", "OWID_WRL"}
    assert "capacity.total" in set(long.indicator_id)
    assert long.indicator_id.notna().all()  # aggregated rows such as "Wind and solar" are dropped
    assert long.year.min() >= 2000


def test_combine_keeps_known_places_sorted():
    part = pd.DataFrame({"entity_code": ["NOR", "MCO", "NGA"], "year": [2024, 2024, 2024],
                         "indicator_id": ["energy.total"] * 3, "value": [1.0, 2.0, 3.0]})
    out = reshape.combine([part], {"NOR", "NGA"})
    assert out.entity_code.tolist() == ["NGA", "NOR"]
    assert str(out.year.dtype) == "int16"


def test_zero_total_energy_means_not_reported(raw_dir):
    frame = read_csv(raw_dir, "owid_energy", verify=False)
    nga_2024 = (frame["iso_code"] == "NGA") & (frame["year"] == 2024)
    frame.loc[nga_2024, ["total_energy_twh", "total_energy_per_capita_kwh"]] = 0.0
    long = reshape.owid_energy_long(frame)
    assert _value(long, "NGA", "energy.total", 2024) is None
    assert _value(long, "NGA", "energy.per_capita", 2024) is None
    assert _value(long, "NGA", "energy.nuclear.share", 2024) == 0.0  # other zeros are real
