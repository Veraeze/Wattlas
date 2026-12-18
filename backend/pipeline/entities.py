"""Which places Wattlas shows, and the one code each place is known by.

Countries keep their ISO 3166 alpha-3 code. World and the six continents use OWID's
own codes. Every other aggregate in the raw files (Energy Institute and Ember
regions, income groups, OECD, OPEC) and historical countries such as the USSR are
dropped: they overlap with real countries and would confuse search and comparison.
"""

import pandas as pd

AGGREGATES = {
    "World": ("OWID_WRL", "world"),
    "Africa": ("OWID_AFR", "continent"),
    "Asia": ("OWID_ASI", "continent"),
    "Europe": ("OWID_EUR", "continent"),
    "North America": ("OWID_NAM", "continent"),
    "South America": ("OWID_SAM", "continent"),
    "Oceania": ("OWID_OCE", "continent"),
}

# Places that exist in the data without an ISO code in the OWID files.
NAMED_COUNTRIES = {"Kosovo": "XKX"}


def code_for(country: str, iso_code: object) -> str | None:
    """The app code for one row of an OWID file, or None to drop the row."""
    if country in AGGREGATES:
        return AGGREGATES[country][0]
    if country in NAMED_COUNTRIES:
        return NAMED_COUNTRIES[country]
    if isinstance(iso_code, str) and len(iso_code) == 3 and not iso_code.startswith("OWID"):
        return iso_code
    return None


def add_codes(frame: pd.DataFrame) -> pd.DataFrame:
    """Attach an entity_code column and drop rows for places we do not show."""
    codes = [code_for(c, i) for c, i in zip(frame["country"], frame["iso_code"])]
    out = frame.assign(entity_code=codes)
    return out[out["entity_code"].notna()]


def build_entities(energy: pd.DataFrame, map_continents: dict[str, str]) -> pd.DataFrame:
    """One row per place, from the OWID energy file (the dataset of record)."""
    names = energy.drop_duplicates("entity_code").set_index("entity_code")["country"]
    kind_by_code = {code: kind for code, kind in AGGREGATES.values()}
    rows = []
    for code, name in names.items():
        kind = kind_by_code.get(code, "country")
        rows.append({
            "code": code,
            "name": name,
            "kind": kind,
            "continent": map_continents.get(code) if kind == "country" else None,
            "on_map": code in map_continents,
        })
    table = pd.DataFrame(rows)
    order = {"world": 0, "continent": 1, "country": 2}
    table = table.sort_values(by=["kind", "name"], key=lambda s: s.map(order) if s.name == "kind" else s)
    return table.reset_index(drop=True)
