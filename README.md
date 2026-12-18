# Wattlas

Interactive atlas of how the world gets its energy. Explore any country's energy mix, electricity generation, oil, gas and coal production and the shift to renewables, with every figure labelled by source and year. Built on Our World in Data and Ember. React + TypeScript, FastAPI, Pandas, Recharts.

Status: Milestone 2 of 6 (data pipeline). The full README arrives with v1.0.

## Data

Raw files live in `backend/data/raw` and are not committed (about 45 MB). The pipeline turns them into small files in `backend/data/processed` (about 2 MB), which are committed.

| File | Where it comes from |
| --- | --- |
| `owid_energy.csv` | [Our World in Data energy dataset](https://ourworldindata.org/energy), downloaded by hand |
| `release_generation_yearly_global.csv` | [Ember yearly electricity data](https://ember-energy.org/data/yearly-electricity-data/), downloaded by hand |
| `owid-co2-data.csv` | [OWID CO2 dataset](https://github.com/owid/co2-data), fetched by `python -m pipeline.fetch` |
| `ne_50m_admin_0_countries.geojson` | [Natural Earth](https://www.naturalearthdata.com) countries, fetched by `python -m pipeline.fetch` |

Every raw file is pinned by checksum in `backend/pipeline/config.py`. A different file stops the build, so a data update is always deliberate.

## Build the data

From `backend/`, with a virtual environment active:

```
pip install -r requirements-dev.txt
python -m pipeline.fetch
python -m pipeline.build
pytest
```

## Licences

Data: Our World in Data, Ember and the Global Carbon Budget under CC BY 4.0; Natural Earth in the public domain.
