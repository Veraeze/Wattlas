"""Turning stored values into Figures and Mixes, with the data rules applied.

Rules (from the Milestone 1 design):
- Every value carries its own year.
- No silent fallback: asking for a year with no value gives "no_data_for_year"
  and the newest year that does exist, never a quiet substitute.
- "not_published": the place has never reported this indicator.
- "older_data": the newest value is more than STALE_YEARS behind the newest year
  any country reports for that indicator.
- A breakdown (mix) is only returned when it is complete and adds up.
"""

from pipeline.catalog import ELECTRICITY_SOURCES, ENERGY_MIX_REQUIRED, ENERGY_SOURCES

from .schemas import Figure, Mix, MixPart
from .store import DataStore

STALE_YEARS = 3
MIX_TOLERANCE = 2.0  # percent


def figure(store: DataStore, code: str, indicator: str, year: int | None = None) -> Figure:
    meta = store.indicators[indicator]
    base = {"indicator": indicator, "label": meta["label"], "unit": meta["unit"], "base": meta["base"],
            "source": meta["source_id"]}
    series = store.get(code, indicator)
    if series is None:
        return Figure(**base, value=None, year=year, status="not_published", latest_year=None)
    if year is None:
        stale = series.last_year < store.latest_year[indicator] - STALE_YEARS
        return Figure(**base, value=series.last_value, year=series.last_year,
                      status="older_data" if stale else "ok", latest_year=None)
    value = series.at(year)
    if value is None:
        return Figure(**base, value=None, year=year, status="no_data_for_year", latest_year=series.last_year)
    return Figure(**base, value=value, year=year, status="ok", latest_year=None)


def figures(store: DataStore, code: str, indicators: list[str], year: int | None) -> list[Figure]:
    return [figure(store, code, i, year) for i in indicators]


def _energy_parts(store: DataStore, code: str, year: int) -> list[MixPart] | None:
    shares = {k: store.get(code, f"energy.{k}.share") for k in ENERGY_SOURCES}
    if any(shares[i.split(".")[1]] is None or shares[i.split(".")[1]].at(year) is None for i in ENERGY_MIX_REQUIRED):
        return None
    parts = []
    for key, label in ENERGY_SOURCES.items():
        share = shares[key].at(year) if shares[key] is not None else None
        if share is None:  # biofuels, unreported where negligible
            continue
        amount = store.get(code, f"energy.{key}.twh")
        parts.append(MixPart(key=key, label=label, share=share, amount=amount.at(year) if amount else None))
    if abs(sum(p.share for p in parts) - 100) > MIX_TOLERANCE:
        return None
    return parts


def _electricity_parts(store: DataStore, code: str, year: int) -> list[MixPart] | None:
    total = store.get(code, "electricity.generation")
    generation = total.at(year) if total else None
    if not generation:
        return None
    parts = []
    for key, label in ELECTRICITY_SOURCES.items():
        amount = store.get(code, f"electricity.{key}.twh")
        value = amount.at(year) if amount else None
        if value is None:
            return None
        parts.append(MixPart(key=key, label=label, share=100 * value / generation, amount=value))
    if abs(sum(p.share for p in parts) - 100) > MIX_TOLERANCE:
        return None
    return parts


def _complete_years(store: DataStore, code: str, family: str) -> list[int]:
    key = ("mix_years", code, family)
    if key not in store.cache:
        store.cache[key] = _find_complete_years(store, code, family)
    return store.cache[key]


def _find_complete_years(store: DataStore, code: str, family: str) -> list[int]:
    anchor = store.get(code, "energy.oil.share" if family == "energy" else "electricity.generation")
    if anchor is None:
        return []
    build = _energy_parts if family == "energy" else _electricity_parts
    return [int(y) for y in anchor.years if build(store, code, int(y)) is not None]


def mix(store: DataStore, code: str, family: str, year: int | None = None) -> Mix:
    build = _energy_parts if family == "energy" else _electricity_parts
    total_id = "energy.total" if family == "energy" else "electricity.generation"
    source = "energy_institute" if family == "energy" else "ember"
    years = _complete_years(store, code, family)
    if not years:
        return Mix(family=family, status="not_published", year=year, latest_year=None, total=None, parts=[],
                   source=source)
    if year is None:
        year = years[-1]
    elif year not in years:
        return Mix(family=family, status="no_data_for_year", year=year, latest_year=years[-1], total=None,
                   parts=[], source=source)
    return Mix(family=family, status="ok", year=year, latest_year=None, total=figure(store, code, total_id, year),
               parts=build(store, code, year), source=source)
