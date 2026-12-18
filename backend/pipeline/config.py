"""Where the pipeline reads from, where it writes to, and which raw files it trusts.

Each raw file is pinned by its SHA-256 checksum. If a file changes (for example a
newer OWID release), the build stops and prints the new checksum, so a data update
is always a deliberate step: review the new file, then update the pin here.
"""

from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BACKEND_DIR / "data" / "raw"
PROCESSED_DIR = BACKEND_DIR / "data" / "processed"

DATASET_VERSION = "2026-12-18"


@dataclass(frozen=True)
class RawFile:
    id: str
    filename: str
    sha256: str
    retrieved_on: str
    how_to_get: str
    url: str | None = None  # stable link, pinned to a commit so the bytes never change


RAW_FILES: dict[str, RawFile] = {
    "owid_energy": RawFile(
        id="owid_energy",
        filename="owid_energy.csv",
        sha256="9d8efc4a9b1cc2ffdfa7f7f6f1e171b2922e0be2d97c0edf2982e874357ed6de",
        retrieved_on="2026-12-18",
        how_to_get="Download the energy dataset CSV from https://ourworldindata.org/energy and save it as owid_energy.csv",
    ),
    "ember_yearly": RawFile(
        id="ember_yearly",
        filename="release_generation_yearly_global.csv",
        sha256="130295933e12e7918c64a998b71aef07e7c139d470b1c0f520a937a1767b3f81",
        retrieved_on="2026-12-18",
        how_to_get="Download 'Yearly electricity data' (global, long format CSV) from https://ember-energy.org/data/yearly-electricity-data/",
    ),
    "owid_co2": RawFile(
        id="owid_co2",
        filename="owid-co2-data.csv",
        sha256="300fb68fe6b0d514ed7f5cf773df77d7e24a495438d84b76e2f39eba1584a0f7",
        retrieved_on="2026-12-18",
        how_to_get="Run: python -m pipeline.fetch",
        url="https://raw.githubusercontent.com/owid/co2-data/7c2082bcb5a4d340aa8b32a3374c68743848e2b0/owid-co2-data.csv",
    ),
    "natural_earth": RawFile(
        id="natural_earth",
        filename="ne_50m_admin_0_countries.geojson",
        sha256="3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb",
        retrieved_on="2026-12-18",
        how_to_get="Run: python -m pipeline.fetch",
        url="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_admin_0_countries.geojson",
    ),
}

# Earliest year kept, by family. Energy-use series start in 1965 (Energy Institute);
# production and CO2 go back further and the long history is worth keeping.
MIN_YEAR = {
    "energy": 1965,
    "production": 1900,
    "electricity": 1965,
    "capacity": 2000,
    "emissions": 1900,
    "context": 1900,
}

# Map outline simplification, in degrees. 0.02 keeps coastlines recognisable at
# full-screen width while keeping world.geojson small.
MAP_SIMPLIFY_DEGREES = 0.05
MAP_COORD_DECIMALS = 2
