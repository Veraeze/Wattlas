"""Response shapes. Every number the API returns travels as a Figure, so the
frontend can always show its unit, its year and its source the same way."""

from typing import Literal

from pydantic import BaseModel

Status = Literal["ok", "older_data", "no_data_for_year", "not_published"]


class Figure(BaseModel):
    indicator: str
    label: str
    unit: str
    base: str | None          # for percentages: what it is a share of
    value: float | None
    year: int | None          # the year the value belongs to (or the year asked for)
    status: Status
    latest_year: int | None   # newest year this place has, when it differs from `year`
    source: str               # source id, see /api/meta


class MixPart(BaseModel):
    key: str
    label: str
    share: float              # percent of the whole
    amount: float | None      # TWh, when published


class Mix(BaseModel):
    family: Literal["energy", "electricity"]
    status: Status
    year: int | None
    latest_year: int | None
    total: Figure | None
    parts: list[MixPart]
    source: str


class Entity(BaseModel):
    code: str
    name: str
    kind: Literal["world", "continent", "country"]
    continent: str | None
    on_map: bool
    has_energy_mix: bool


class Profile(BaseModel):
    entity: Entity
    year: int | None
    headline: list[Figure]
    energy_mix: Mix
    electricity_mix: Mix
    energy_groups: list[Figure]
    electricity_groups: list[Figure]
    production: list[Figure]
    capacity: list[Figure]
    emissions: list[Figure]


class Point(BaseModel):
    year: int
    value: float


class SeriesOut(BaseModel):
    indicator: str
    label: str
    unit: str
    base: str | None
    source: str
    points: list[Point]


class SeriesResponse(BaseModel):
    entity: Entity
    series: list[SeriesOut]


class MapValue(BaseModel):
    code: str
    value: float | None
    year: int | None
    status: Status
    latest_year: int | None


class MapResponse(BaseModel):
    indicator: str
    label: str
    unit: str
    base: str | None
    source: str
    year: int
    min: float | None
    max: float | None
    countries_with_data: int
    values: list[MapValue]


class ComparedEntity(BaseModel):
    entity: Entity
    metrics: list[Figure]
    electricity_mix: Mix
    energy_mix: Mix


class CompareResponse(BaseModel):
    year: int | None
    entities: list[ComparedEntity]
