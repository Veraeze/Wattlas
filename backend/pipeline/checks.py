"""Consistency checks run on every build.

"error" stops the build: the data would mislead. "warning" is recorded in the
manifest so it is visible, but the build goes on.
"""

from dataclasses import asdict, dataclass

import pandas as pd

from .catalog import ELECTRICITY_MIX_TWH, ENERGY_MIX, ENERGY_MIX_REQUIRED, INDICATORS

SHARE_TOLERANCE = 0.5      # percentage points above 100 still accepted as rounding
MIX_TOLERANCE = 1.0        # a mix may add up to 99..101 %
GENERATION_TOLERANCE = 0.01  # sources may differ from total generation by 1 %
# The world as a whole cannot import electricity, so it has no value for this.
NOT_EXPECTED_FOR_WORLD = {"electricity.net_imports"}


@dataclass
class Check:
    name: str
    status: str   # ok | warning | error
    detail: str

    def as_dict(self) -> dict:
        return asdict(self)


def _wide(long: pd.DataFrame, ids: list[str]) -> pd.DataFrame:
    subset = long[long["indicator_id"].isin(ids)]
    return subset.pivot_table(index=["entity_code", "year"], columns="indicator_id", values="value")


def no_duplicates(long: pd.DataFrame) -> Check:
    dupes = int(long.duplicated(["entity_code", "year", "indicator_id"]).sum())
    return Check("no_duplicates", "error" if dupes else "ok", f"{dupes} duplicate values")


def no_invalid_negatives(long: pd.DataFrame) -> Check:
    unsigned = {i.id for i in INDICATORS if not i.signed}
    bad = long[long["indicator_id"].isin(unsigned) & (long["value"] < 0)]
    return Check("no_invalid_negatives", "error" if len(bad) else "ok",
                 f"{len(bad)} negative values" + (f", e.g. {bad.iloc[0].to_dict()}" if len(bad) else ""))


def shares_in_range(long: pd.DataFrame) -> Check:
    shares = {i.id for i in INDICATORS if i.unit == "%"}
    subset = long[long["indicator_id"].isin(shares)]
    bad = subset[(subset["value"] < 0) | (subset["value"] > 100 + SHARE_TOLERANCE)]
    return Check("shares_in_range", "error" if len(bad) else "ok", f"{len(bad)} shares outside 0 to 100 %")


def energy_mix_adds_up(long: pd.DataFrame) -> Check:
    wide = _wide(long, ENERGY_MIX).dropna(subset=ENERGY_MIX_REQUIRED)
    off = wide[(wide.fillna(0).sum(axis=1) - 100).abs() > MIX_TOLERANCE]
    return Check("energy_mix_adds_up", "warning" if len(off) else "ok",
                 f"{len(off)} of {len(wide)} complete country-years outside 100 \u00b1 {MIX_TOLERANCE} %")


def electricity_mix_adds_up(long: pd.DataFrame) -> Check:
    wide = _wide(long, ELECTRICITY_MIX_TWH + ["electricity.generation"])
    wide = wide[wide["electricity.generation"] > 0].dropna()
    parts = wide[ELECTRICITY_MIX_TWH].sum(axis=1)
    rel = (parts - wide["electricity.generation"]).abs() / wide["electricity.generation"]
    off = wide[rel > GENERATION_TOLERANCE]
    return Check("electricity_mix_adds_up", "warning" if len(off) else "ok",
                 f"{len(off)} of {len(wide)} country-years differ from total generation by more than 1 %")


def every_indicator_has_data(long: pd.DataFrame) -> Check:
    present = set(long["indicator_id"].unique())
    missing = [i.id for i in INDICATORS if i.id not in present]
    return Check("every_indicator_has_data", "error" if missing else "ok",
                 f"no values for: {', '.join(missing)}" if missing else "all indicators have values")


def world_is_complete(long: pd.DataFrame) -> Check:
    world = set(long.loc[long["entity_code"] == "OWID_WRL", "indicator_id"].unique())
    missing = [i.id for i in INDICATORS if i.id not in world and i.id not in NOT_EXPECTED_FOR_WORLD]
    return Check("world_is_complete", "error" if missing else "ok",
                 f"World lacks: {', '.join(missing)}" if missing else "World has every indicator")


def countries_on_map(entities: pd.DataFrame) -> Check:
    countries = entities[entities["kind"] == "country"]
    off = countries.loc[~countries["on_map"], "name"].tolist()
    return Check("countries_on_map", "ok",
                 f"{len(countries) - len(off)} of {len(countries)} countries have a map shape; "
                 f"the rest are reachable by search")


def run_all(long: pd.DataFrame, entities: pd.DataFrame) -> list[Check]:
    return [
        no_duplicates(long),
        no_invalid_negatives(long),
        shares_in_range(long),
        energy_mix_adds_up(long),
        electricity_mix_adds_up(long),
        every_indicator_has_data(long),
        world_is_complete(long),
        countries_on_map(entities),
    ]
