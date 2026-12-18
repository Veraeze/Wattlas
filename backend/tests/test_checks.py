import pandas as pd

from pipeline import checks


def frame(rows):
    return pd.DataFrame(rows, columns=["entity_code", "year", "indicator_id", "value"])


def test_duplicates_are_errors():
    long = frame([("NOR", 2024, "energy.total", 1.0), ("NOR", 2024, "energy.total", 2.0)])
    assert checks.no_duplicates(long).status == "error"


def test_negative_amounts_are_errors_but_net_imports_may_be_negative():
    assert checks.no_invalid_negatives(frame([("NOR", 2024, "energy.total", -1.0)])).status == "error"
    assert checks.no_invalid_negatives(frame([("NOR", 2024, "electricity.net_imports", -1.0)])).status == "ok"


def test_shares_above_100_are_errors():
    assert checks.shares_in_range(frame([("NOR", 2024, "energy.oil.share", 100.4)])).status == "ok"
    assert checks.shares_in_range(frame([("NOR", 2024, "energy.oil.share", 120.0)])).status == "error"


def test_energy_mix_that_does_not_add_up_is_a_warning():
    shares = {"coal": 10, "oil": 10, "gas": 10, "nuclear": 10, "hydro": 10, "solar": 10, "wind": 10,
              "other_renewables": 10}
    long = frame([("NOR", 2024, f"energy.{k}.share", float(v)) for k, v in shares.items()])
    assert checks.energy_mix_adds_up(long).status == "warning"
    long = pd.concat([long, frame([("NOR", 2024, "energy.biofuels.share", 20.0)])])
    assert checks.energy_mix_adds_up(long).status == "ok"


def test_electricity_sources_must_match_generation():
    sources = ["coal", "gas", "oil", "nuclear", "hydro", "solar", "wind", "bioenergy", "other_renewables"]
    rows = [("NGA", 2024, f"electricity.{s}.twh", 5.0) for s in sources]
    good = frame(rows + [("NGA", 2024, "electricity.generation", 45.0)])
    bad = frame(rows + [("NGA", 2024, "electricity.generation", 50.0)])
    assert checks.electricity_mix_adds_up(good).status == "ok"
    assert checks.electricity_mix_adds_up(bad).status == "warning"


def test_indicators_without_any_value_are_errors():
    assert checks.every_indicator_has_data(frame([("NOR", 2024, "energy.total", 1.0)])).status == "error"
