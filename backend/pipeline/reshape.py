"""Wide raw tables in, one long table out: entity_code, year, indicator_id, value.

A blank in the source never becomes a row, so "no data" stays distinct from zero.
"""

import pandas as pd

from .catalog import INDICATORS, Indicator
from .config import MIN_YEAR
from .entities import add_codes

COLUMNS = ["entity_code", "year", "indicator_id", "value"]


def _melt_owid(frame: pd.DataFrame, indicators: list[Indicator]) -> pd.DataFrame:
    coded = add_codes(frame)
    by_column = {i.column: i for i in indicators}
    long = coded.melt(id_vars=["entity_code", "year"], value_vars=list(by_column),
                      var_name="column", value_name="value").dropna(subset=["value"])
    long["indicator_id"] = long["column"].map({c: i.id for c, i in by_column.items()})
    blank_if_zero = long["column"].map({c: i.zero_is_blank for c, i in by_column.items()})
    long = long.loc[~(blank_if_zero & (long["value"] == 0))]
    min_year = long["column"].map({c: MIN_YEAR[i.family] for c, i in by_column.items()})
    return long.loc[long["year"] >= min_year, COLUMNS]


def owid_energy_long(frame: pd.DataFrame) -> pd.DataFrame:
    return _melt_owid(frame, [i for i in INDICATORS if i.dataset == "owid_energy"])


def owid_co2_long(frame: pd.DataFrame) -> pd.DataFrame:
    return _melt_owid(frame, [i for i in INDICATORS if i.dataset == "owid_co2"])


def ember_capacity_long(frame: pd.DataFrame) -> pd.DataFrame:
    """Installed capacity for countries and World. Ember's other regions are
    defined differently from OWID's continents, so they are left out."""
    indicators = {i.column: i.id for i in INDICATORS if i.dataset == "ember_yearly"}
    is_country = frame["Area type"].eq("Country or economy") & frame["ISO 3 code"].notna()
    is_world = frame["Area"].eq("World")
    rows = frame[(is_country | is_world) & frame["Electricity source"].isin(list(indicators))]
    rows = rows.dropna(subset=["Capacity (GW)"])
    out = pd.DataFrame({
        "entity_code": rows["ISO 3 code"].where(~rows["Area"].eq("World"), "OWID_WRL"),
        "year": rows["Year"],
        "indicator_id": rows["Electricity source"].map(indicators),
        "value": rows["Capacity (GW)"],
    })
    return out[out["year"] >= MIN_YEAR["capacity"]]


def combine(parts: list[pd.DataFrame], entity_codes: set[str]) -> pd.DataFrame:
    """Stack all sources, keep known places only, sort so output files are stable."""
    long = pd.concat(parts, ignore_index=True)
    long = long[long["entity_code"].isin(entity_codes)]
    long = long.astype({"entity_code": "string", "indicator_id": "string", "year": "int16", "value": "float64"})
    return long.sort_values(["entity_code", "indicator_id", "year"]).reset_index(drop=True)
