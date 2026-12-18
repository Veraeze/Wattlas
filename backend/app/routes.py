"""The API endpoints. All are read-only GETs."""

from typing import Annotated

from fastapi import APIRouter, Query, Request, Response

from .errors import ApiError
from .figures import figure, figures, mix
from .schemas import (CompareResponse, ComparedEntity, Entity, MapResponse, MapValue, Point, Profile,
                      SeriesOut, SeriesResponse)
from .store import DataStore

router = APIRouter(prefix="/api")

Year = Annotated[int | None, Query(ge=1900, le=2100)]

HEADLINE = ["energy.total", "energy.per_capita", "electricity.generation", "electricity.per_capita",
            "electricity.low_carbon.share", "emissions.electricity_intensity", "context.population"]
GROUPS = ["fossil", "low_carbon", "renewables"]
PRODUCTION = ["production.oil", "production.gas", "production.coal"]
CAPACITY = ["capacity.solar", "capacity.wind", "capacity.total"]
EMISSIONS = ["emissions.co2.coal", "emissions.co2.oil", "emissions.co2.gas", "emissions.co2.flaring",
             "emissions.electricity", "emissions.electricity_intensity"]
COMPARE = ["electricity.low_carbon.share", "electricity.fossil.share", "energy.renewables.share",
           "energy.fossil.share", "energy.per_capita", "electricity.per_capita",
           "emissions.electricity_intensity"]
DEFAULT_MAP_INDICATOR = "electricity.low_carbon.share"
MAX_SERIES = 24
MAX_COMPARE = 3


def _store(request: Request) -> DataStore:
    return request.app.state.store


def _entity(store: DataStore, code: str) -> Entity:
    found = store.entity_by_code.get(code.upper()) or store.entity_by_code.get(code)
    if found is None:
        raise ApiError("UNKNOWN_ENTITY", f"No place with code {code}.", "code", http_status=404)
    return Entity(**found)


def _indicator(store: DataStore, indicator: str, field: str = "indicator") -> str:
    if indicator not in store.indicators:
        raise ApiError("UNKNOWN_INDICATOR", f"No indicator called {indicator}.", field)
    return indicator


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/meta")
def meta(request: Request) -> dict:
    store = _store(request)
    m = store.manifest
    return {
        "app": m["app"],
        "dataset_version": m["dataset_version"],
        "raw_files": m["raw_files"],
        "years": m["years"],
        "sources": list(store.sources.values()),
        "indicators": [i | {"latest_year": store.latest_year.get(i["id"]), "map_year": store.map_year.get(i["id"]),
                            "map_first_year": store.map_first_year.get(i["id"])}
                       for i in store.indicators.values()],
        "default_map_indicator": DEFAULT_MAP_INDICATOR,
        "stale_after_years": 3,
    }


@router.get("/entities", response_model=list[Entity])
def entities(request: Request) -> list[Entity]:
    return [Entity(**e) for e in _store(request).entities]


@router.get("/map", response_model=MapResponse)
def world_map(request: Request, indicator: str = DEFAULT_MAP_INDICATOR, year: Year = None) -> MapResponse:
    store = _store(request)
    _indicator(store, indicator)
    meta = store.indicators[indicator]
    year = year or store.map_year.get(indicator, store.latest_year[indicator])
    values = []
    for e in store.entities:
        if e["kind"] != "country" or not e["on_map"]:
            continue
        f = figure(store, e["code"], indicator, year)
        values.append(MapValue(code=e["code"], value=f.value, year=f.year, status=f.status,
                               latest_year=f.latest_year))
    present = [v.value for v in values if v.value is not None]
    return MapResponse(indicator=indicator, label=meta["label"], unit=meta["unit"], base=meta["base"],
                       source=meta["source_id"], year=year, min=min(present, default=None),
                       max=max(present, default=None), countries_with_data=len(present), values=values)


@router.get("/entities/{code}/profile", response_model=Profile)
def profile(request: Request, code: str, year: Year = None) -> Profile:
    store = _store(request)
    entity = _entity(store, code)
    c = entity.code
    return Profile(
        entity=entity,
        year=year,
        headline=figures(store, c, HEADLINE, year),
        energy_mix=mix(store, c, "energy", year),
        electricity_mix=mix(store, c, "electricity", year),
        energy_groups=figures(store, c, [f"energy.{g}.share" for g in GROUPS], year),
        electricity_groups=figures(store, c, [f"electricity.{g}.share" for g in GROUPS], year),
        production=figures(store, c, PRODUCTION, year),
        capacity=figures(store, c, CAPACITY, year),
        emissions=figures(store, c, EMISSIONS, year),
    )


@router.get("/entities/{code}/series", response_model=SeriesResponse)
def series(request: Request, code: str, indicators: str,
           start: Annotated[int | None, Query(alias="from", ge=1900, le=2100)] = None,
           end: Annotated[int | None, Query(alias="to", ge=1900, le=2100)] = None) -> SeriesResponse:
    store = _store(request)
    entity = _entity(store, code)
    ids = [i.strip() for i in indicators.split(",") if i.strip()]
    if not ids:
        raise ApiError("NO_INDICATORS", "Name at least one indicator.", "indicators")
    if len(ids) > MAX_SERIES:
        raise ApiError("TOO_MANY_INDICATORS", f"Ask for at most {MAX_SERIES} indicators at once.", "indicators")
    if start is not None and end is not None and start > end:
        raise ApiError("INVALID_RANGE", "'from' must not be after 'to'.", "from")
    out = []
    for indicator in dict.fromkeys(ids):
        meta = store.indicators[_indicator(store, indicator, "indicators")]
        s = store.get(entity.code, indicator)
        points = [] if s is None else [
            Point(year=int(y), value=float(v)) for y, v in zip(s.years, s.values)
            if (start is None or y >= start) and (end is None or y <= end)
        ]
        out.append(SeriesOut(indicator=indicator, label=meta["label"], unit=meta["unit"], base=meta["base"],
                             source=meta["source_id"], points=points))
    return SeriesResponse(entity=entity, series=out)


@router.get("/compare", response_model=CompareResponse)
def compare(request: Request, codes: str, year: Year = None) -> CompareResponse:
    store = _store(request)
    wanted = list(dict.fromkeys(c.strip().upper() for c in codes.split(",") if c.strip()))
    if not wanted:
        raise ApiError("NO_ENTITIES", "Name at least one place.", "codes")
    if len(wanted) > MAX_COMPARE:
        raise ApiError("TOO_MANY_ENTITIES", f"Compare at most {MAX_COMPARE} places.", "codes")
    result = []
    for code in wanted:
        entity = _entity(store, code)
        result.append(ComparedEntity(
            entity=entity,
            metrics=figures(store, entity.code, COMPARE, year),
            electricity_mix=mix(store, entity.code, "electricity", year),
            energy_mix=mix(store, entity.code, "energy", year),
        ))
    return CompareResponse(year=year, entities=result)


@router.get("/geo/world")
def world_outline(request: Request) -> Response:
    return Response(content=_store(request).world_outline, media_type="application/geo+json",
                    headers={"Cache-Control": "public, max-age=86400"})
