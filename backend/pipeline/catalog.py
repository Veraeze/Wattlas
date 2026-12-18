"""The indicators Wattlas shows, and where each one comes from.

This is the only place that knows raw column names. Everything downstream (the
processed tables, the API, the frontend) uses the app ids defined here, such as
"electricity.solar.share".

Families never mix: "energy" is total (primary) energy, "production" is fossil fuel
production, "electricity" is power generation, "capacity" is installed power
capacity, "emissions" is greenhouse gases. A chart only ever combines indicators
from one family.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Source:
    id: str
    name: str
    publisher: str
    url: str
    licence: str


SOURCES: dict[str, Source] = {
    s.id: s
    for s in [
        Source("energy_institute", "Statistical Review of World Energy", "Energy Institute",
               "https://www.energyinst.org/statistical-review", "CC BY 4.0 via Our World in Data"),
        Source("ember", "Yearly Electricity Data", "Ember",
               "https://ember-energy.org/data/yearly-electricity-data/", "CC BY 4.0"),
        Source("eia_ei", "International Energy Data and Statistical Review of World Energy",
               "U.S. EIA and Energy Institute", "https://ourworldindata.org/energy", "CC BY 4.0 via Our World in Data"),
        Source("global_carbon_budget", "Global Carbon Budget", "Global Carbon Project",
               "https://globalcarbonbudget.org", "CC BY 4.0 via Our World in Data"),
        Source("owid_population", "Population", "Our World in Data",
               "https://ourworldindata.org/population-sources", "CC BY 4.0"),
        Source("natural_earth", "Admin 0 Countries 1:50m", "Natural Earth",
               "https://www.naturalearthdata.com", "Public domain"),
    ]
}


@dataclass(frozen=True)
class Indicator:
    id: str
    family: str
    label: str
    unit: str
    dataset: str          # raw file id from config.RAW_FILES
    column: str           # raw column, or a source name for Ember
    source_id: str
    base: str | None = None   # what a percentage is a share of
    signed: bool = False      # True when negative values are valid
    zero_is_blank: bool = False  # a 0 here can only mean "not reported"
    decimals: int = 1


ENERGY_SOURCES = {
    "coal": "Coal",
    "oil": "Oil",
    "gas": "Gas",
    "nuclear": "Nuclear",
    "hydro": "Hydro",
    "solar": "Solar",
    "wind": "Wind",
    "biofuels": "Biofuels",
    # OWID names this "including bioenergy", but it excludes biofuels, which have
    # their own columns. With biofuels the nine shares add up to 100%.
    "other_renewables": "Other renewables",
}
ENERGY_RAW_PREFIX = {k: k for k in ENERGY_SOURCES} | {
    "other_renewables": "other_renewables_including_bioenergy",
}

ELECTRICITY_SOURCES = {
    "coal": "Coal",
    "gas": "Gas",
    "oil": "Oil",
    "nuclear": "Nuclear",
    "hydro": "Hydro",
    "solar": "Solar",
    "wind": "Wind",
    "bioenergy": "Bioenergy",
    "other_renewables": "Other renewables",
}
ELECTRICITY_RAW_PREFIX = {k: k for k in ELECTRICITY_SOURCES} | {
    "other_renewables": "other_renewables_excluding_bioenergy",
}

GROUPS = {"fossil": ("fossil_fuels", "Fossil fuels"),
          "low_carbon": ("low_carbon", "Low-carbon"),
          "renewables": ("renewables", "Renewables")}

CAPACITY_SOURCES = {
    "solar": "Solar",
    "wind": "Wind",
    "hydro": "Hydro",
    "bioenergy": "Bioenergy",
    "other_renewables": "Other renewables",
    "nuclear": "Nuclear",
    "coal": "Coal",
    "gas": "Gas",
    "other_fossil": "Other fossil",
    "total": "Total generation",
}

CO2_FUELS = {"coal": "Coal", "oil": "Oil", "gas": "Gas", "flaring": "Gas flaring"}

TOTAL_ENERGY = "of total energy"
GENERATION = "of electricity generation"


def _build() -> list[Indicator]:
    out: list[Indicator] = []
    add = out.append

    # Total energy (primary energy, substitution method)
    # A place where people live cannot use zero energy: OWID writes 0 for a few
    # territories it has no figure for (Tuvalu, Réunion...), so 0 is dropped.
    add(Indicator("energy.total", "energy", "Total energy", "TWh", "owid_energy", "total_energy_twh", "eia_ei",
                  decimals=0, zero_is_blank=True))
    add(Indicator("energy.per_capita", "energy", "Energy per person", "kWh", "owid_energy",
                  "total_energy_per_capita_kwh", "eia_ei", decimals=0, zero_is_blank=True))
    for key, label in ENERGY_SOURCES.items():
        raw = ENERGY_RAW_PREFIX[key]
        add(Indicator(f"energy.{key}.twh", "energy", label, "TWh", "owid_energy", f"{raw}_energy_twh", "energy_institute"))
        add(Indicator(f"energy.{key}.share", "energy", label, "%", "owid_energy", f"{raw}_energy_share_pct",
                      "energy_institute", base=TOTAL_ENERGY))
    for key, (raw, label) in GROUPS.items():
        add(Indicator(f"energy.{key}.share", "energy", label, "%", "owid_energy", f"{raw}_energy_share_pct",
                      "energy_institute", base=TOTAL_ENERGY))

    # Production (fossil fuels only, in energy units)
    for key in ("oil", "gas", "coal"):
        add(Indicator(f"production.{key}", "production", f"{key.capitalize()} production", "TWh", "owid_energy",
                      f"{key}_production_twh", "energy_institute", decimals=0))

    # Electricity
    add(Indicator("electricity.generation", "electricity", "Electricity generation", "TWh", "owid_energy",
                  "electricity_generation_twh", "ember"))
    add(Indicator("electricity.demand", "electricity", "Electricity demand", "TWh", "owid_energy",
                  "electricity_demand_twh", "ember"))
    add(Indicator("electricity.per_capita", "electricity", "Electricity per person", "kWh", "owid_energy",
                  "electricity_generation_per_capita_kwh", "ember", decimals=0))
    add(Indicator("electricity.net_imports", "electricity", "Net imports", "TWh", "owid_energy",
                  "electricity_net_imports_twh", "ember", signed=True))
    for key, label in ELECTRICITY_SOURCES.items():
        raw = ELECTRICITY_RAW_PREFIX[key]
        add(Indicator(f"electricity.{key}.twh", "electricity", label, "TWh", "owid_energy",
                      f"{raw}_electricity_twh", "ember"))
        add(Indicator(f"electricity.{key}.share", "electricity", label, "%", "owid_energy",
                      f"{raw}_electricity_share_pct", "ember", base=GENERATION))
    for key, (raw, label) in GROUPS.items():
        add(Indicator(f"electricity.{key}.share", "electricity", label, "%", "owid_energy",
                      f"{raw}_electricity_share_pct", "ember", base=GENERATION))

    # Installed capacity (Ember)
    for key, ember_name in CAPACITY_SOURCES.items():
        label = "Total capacity" if key == "total" else ember_name
        add(Indicator(f"capacity.{key}", "capacity", label, "GW", "ember_yearly", ember_name, "ember", decimals=1))

    # Emissions
    add(Indicator("emissions.electricity_intensity", "emissions", "Carbon intensity of electricity", "gCO\u2082e/kWh",
                  "owid_energy", "electricity_carbon_intensity_gco2eq_per_kwh", "ember", decimals=0))
    add(Indicator("emissions.electricity", "emissions", "Emissions from electricity", "Mt CO\u2082e",
                  "owid_energy", "electricity_emissions_mtco2eq", "ember", decimals=0))
    for key, label in CO2_FUELS.items():
        add(Indicator(f"emissions.co2.{key}", "emissions", f"CO\u2082 from {label.lower()}", "Mt CO\u2082",
                      "owid_co2", f"{key}_co2", "global_carbon_budget", decimals=0))

    # Context
    add(Indicator("context.population", "context", "Population", "people", "owid_energy", "population",
                  "owid_population", decimals=0))
    return out


INDICATORS: list[Indicator] = _build()
INDICATOR_BY_ID: dict[str, Indicator] = {i.id: i for i in INDICATORS}

# Groups of indicators that must add up to a whole, used by the consistency checks
# and later by the API to decide whether a breakdown can be drawn.
ENERGY_MIX = [f"energy.{k}.share" for k in ENERGY_SOURCES]
# Biofuels are reported for only about 60 countries; elsewhere they are too small to
# list. A mix is complete when the other eight shares exist; a missing biofuels share
# then counts as zero when adding up.
ENERGY_MIX_REQUIRED = [i for i in ENERGY_MIX if i != "energy.biofuels.share"]
ELECTRICITY_MIX_TWH = [f"electricity.{k}.twh" for k in ELECTRICITY_SOURCES]


def required_columns(dataset: str) -> set[str]:
    """Raw columns the build needs from one dataset."""
    cols = {i.column for i in INDICATORS if i.dataset == dataset}
    if dataset == "ember_yearly":
        return {"Area", "ISO 3 code", "Year", "Area type", "Electricity source", "Capacity (GW)"}
    return cols | {"country", "year", "iso_code"}
