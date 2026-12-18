"""Small, hand-made raw files that look like the real ones.

Places: World, Africa, Norway (full energy mix), Nigeria (no energy mix, real
zeros for nuclear), Kosovo (no ISO code in OWID), and two rows that must be
dropped: an Energy Institute region and the USSR.
"""

import json
from pathlib import Path

import pandas as pd
import pytest

from pipeline.catalog import CAPACITY_SOURCES, INDICATORS, required_columns

MIX_NORWAY = {"coal": 2.0, "oil": 30.0, "gas": 8.0, "nuclear": 0.0, "hydro": 45.0, "solar": 0.5,
              "wind": 10.0, "other_renewables": 3.5, "biofuels": 1.0}
ELEC_NIGERIA = {"coal": 0.0, "gas": 29.0, "oil": 0.0, "nuclear": 0.0, "hydro": 13.0, "solar": 3.0,
                "wind": 0.0, "bioenergy": 0.0, "other_renewables": 0.0}


def _energy_row(country, iso, year, **values):
    row = {c: None for c in sorted(required_columns("owid_energy"))}
    row.update({"country": country, "iso_code": iso, "year": year})
    row.update(values)
    return row


def _column(indicator_id: str) -> str:
    return next(i.column for i in INDICATORS if i.id == indicator_id)


def energy_frame() -> pd.DataFrame:
    rows = []
    for year in (1960, 2024, 2025):
        world = {_column(i.id): 10.0 for i in INDICATORS if i.dataset == "owid_energy"}
        world.update({_column(f"energy.{k}.share"): v for k, v in MIX_NORWAY.items()})
        world[_column("electricity.net_imports")] = None
        world[_column("energy.total")] = 164494.1
        rows.append(_energy_row("World", None, year, **world))
        rows.append(_energy_row("Africa", None, year, **{_column("energy.total"): 9000.0}))
        norway = {_column(f"energy.{k}.share"): v for k, v in MIX_NORWAY.items()}
        norway.update({_column("energy.total"): 500.0, _column("electricity.net_imports"): -10.0})
        rows.append(_energy_row("Norway", "NOR", year, **norway))
        nigeria = {_column(f"electricity.{k}.twh"): v for k, v in ELEC_NIGERIA.items()}
        nigeria.update({_column("electricity.generation"): 45.0, _column("energy.nuclear.share"): 0.0,
                        _column("energy.total"): 530.0, _column("production.oil"): 917.5})
        rows.append(_energy_row("Nigeria", "NGA", year, **nigeria))
        rows.append(_energy_row("Kosovo", None, year, **{_column("energy.total"): 30.0}))
        rows.append(_energy_row("Europe (EI)", None, year, **{_column("energy.total"): 1.0}))
        rows.append(_energy_row("USSR", None, year, **{_column("energy.total"): 1.0}))
    nigeria_2025 = rows[-4]
    nigeria_2025[_column("energy.total")] = None  # a real gap: 2025 not yet reported
    return pd.DataFrame(rows)


def co2_frame() -> pd.DataFrame:
    cols = sorted(required_columns("owid_co2"))
    rows = []
    for country, iso in [("World", None), ("Norway", "NOR"), ("Nigeria", "NGA"), ("Monaco", "MCO")]:
        row = {c: 1.0 for c in cols}
        row.update({"country": country, "iso_code": iso, "year": 2024})
        rows.append(row)
    return pd.DataFrame(rows)


def ember_frame() -> pd.DataFrame:
    rows = []
    for area, iso, kind in [("World", None, "Region"), ("Nigeria", "NGA", "Country or economy"),
                            ("Africa", None, "Region")]:
        for name in CAPACITY_SOURCES.values():
            rows.append({"Area": area, "ISO 3 code": iso, "Year": 2025, "Area type": kind,
                         "Electricity source": name, "Capacity (GW)": 2.0})
        rows.append({"Area": area, "ISO 3 code": iso, "Year": 2025, "Area type": kind,
                     "Electricity source": "Wind and solar", "Capacity (GW)": 4.0})
    rows.append({"Area": "Nigeria", "ISO 3 code": "NGA", "Year": 1999, "Area type": "Country or economy",
                 "Electricity source": "Solar", "Capacity (GW)": 0.0})
    return pd.DataFrame(rows)


def square(x, y, size=4.0, clockwise=False):
    ring = [[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]
    return ring[::-1] if clockwise else ring


def feature(adm0, iso_eh, name, continent, ring):
    return {"type": "Feature",
            "properties": {"ADM0_A3": adm0, "ISO_A3_EH": iso_eh, "NAME": name, "CONTINENT": continent},
            "geometry": {"type": "Polygon", "coordinates": [ring]}}


def outline_dict() -> dict:
    return {"type": "FeatureCollection", "features": [
        feature("NOR", "NOR", "Norway", "Europe", square(5, 58)),
        feature("NGA", "NGA", "Nigeria", "Africa", square(3, 4)),
        feature("KOS", "-99", "Kosovo", "Europe", square(20, 42, 1)),
        feature("SOM", "SOM", "Somalia", "Africa", square(42, 0)),
        feature("SOL", "-99", "Somaliland", "Africa", square(42, 4)),
        feature("KAS", "-99", "Siachen Glacier", "Asia", square(77, 35, 1)),
        feature("ATA", "ATA", "Antarctica", "Antarctica", square(0, -80, 20)),
        feature("TUV", "TUV", "Tuvalu", "Oceania", square(179, -8, 0.001)),
    ]}


def write_raw(raw: Path) -> Path:
    raw.mkdir(parents=True, exist_ok=True)
    energy_frame().to_csv(raw / "owid_energy.csv", index=False)
    co2_frame().to_csv(raw / "owid-co2-data.csv", index=False)
    ember_frame().to_csv(raw / "release_generation_yearly_global.csv", index=False)
    (raw / "ne_50m_admin_0_countries.geojson").write_text(json.dumps(outline_dict()))
    return raw


@pytest.fixture
def raw_dir(tmp_path: Path) -> Path:
    return write_raw(tmp_path / "raw")


@pytest.fixture(scope="session")
def fixture_data_dir(tmp_path_factory) -> Path:
    """Processed files built by the real pipeline from the small raw files above."""
    from pipeline.build import build

    root = tmp_path_factory.mktemp("fixture")
    build(write_raw(root / "raw"), root / "processed", verify=False)
    return root / "processed"


@pytest.fixture(scope="session")
def client(fixture_data_dir):
    from fastapi.testclient import TestClient

    from app.main import create_app

    return TestClient(create_app(fixture_data_dir))
