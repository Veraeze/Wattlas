"""Loads the processed data once at startup and answers lookups from memory.

The whole dataset is about 476,000 values, so it fits comfortably in memory and
every request is a dictionary lookup rather than a file read.
"""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

MAP_COVERAGE = 0.8  # share of the best year's country count the default map year must reach
MAP_START_COVERAGE = 0.3  # the year ruler starts once this share of countries report


@dataclass(frozen=True)
class Series:
    years: np.ndarray    # sorted ascending
    values: np.ndarray

    def at(self, year: int) -> float | None:
        i = int(np.searchsorted(self.years, year))
        if i < len(self.years) and self.years[i] == year:
            return float(self.values[i])
        return None

    @property
    def last_year(self) -> int:
        return int(self.years[-1])

    @property
    def last_value(self) -> float:
        return float(self.values[-1])


class DataStore:
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.manifest: dict = json.loads((data_dir / "manifest.json").read_text(encoding="utf-8"))

        entities = pd.read_parquet(data_dir / "entities.parquet")
        entities["continent"] = entities["continent"].astype(object).where(entities["continent"].notna(), None)
        self.entities: list[dict] = entities.to_dict("records")
        self.entity_by_code: dict[str, dict] = {e["code"]: e for e in self.entities}

        indicators = pd.read_parquet(data_dir / "indicators.parquet")
        indicators["base"] = indicators["base"].astype(object).where(indicators["base"].notna(), None)
        self.indicators: dict[str, dict] = {i["id"]: i for i in indicators.to_dict("records")}
        self.sources: dict[str, dict] = {
            s["id"]: s for s in pd.read_parquet(data_dir / "sources.parquet").to_dict("records")
        }

        obs = pd.read_parquet(data_dir / "observations.parquet")
        obs = obs.sort_values(["entity_code", "indicator_id", "year"], kind="stable").reset_index(drop=True)
        self.series: dict[tuple[str, str], Series] = {}
        codes = obs["entity_code"].to_numpy(dtype=object)
        ids = obs["indicator_id"].to_numpy(dtype=object)
        years = obs["year"].to_numpy(dtype=int)
        values = obs["value"].to_numpy(dtype=float)
        # Rows are sorted, so each (place, indicator) is one contiguous run.
        change = np.flatnonzero((codes[1:] != codes[:-1]) | (ids[1:] != ids[:-1])) + 1
        starts = np.concatenate(([0], change))
        ends = np.concatenate((change, [len(obs)]))
        for a, b in zip(starts, ends):
            self.series[(codes[a], ids[a])] = Series(years[a:b], values[a:b])

        # Newest year any country reports, per indicator: the reference for "older data"
        # and the default year for the map.
        countries = {e["code"] for e in self.entities if e["kind"] == "country"}
        self.latest_year: dict[str, int] = (
            obs[obs["entity_code"].isin(countries)].groupby("indicator_id")["year"].max().astype(int).to_dict()
        )
        world_latest = obs.groupby("indicator_id")["year"].max().astype(int).to_dict()
        for indicator, year in world_latest.items():
            self.latest_year.setdefault(indicator, year)

        # The map opens on the newest year that most countries have reported: for
        # electricity that is 2024 (about 200 countries) rather than 2025 (about 90).
        per_year = obs[obs["entity_code"].isin(countries)].groupby(["indicator_id", "year"]).size()
        self.map_year: dict[str, int] = {}
        self.map_first_year: dict[str, int] = {}
        for indicator, counts in per_year.groupby(level=0):
            counts = counts.droplevel(0)
            good = counts[counts >= MAP_COVERAGE * counts.max()]
            self.map_year[indicator] = int(good.index.max())
            enough = counts[counts >= MAP_START_COVERAGE * counts.max()]
            self.map_first_year[indicator] = int(enough.index.min())

        self.world_outline: bytes = (data_dir / "world.geojson").read_bytes()
        self.cache: dict = {}  # derived answers that never change, such as complete mix years

    def get(self, code: str, indicator: str) -> Series | None:
        return self.series.get((code, indicator))
