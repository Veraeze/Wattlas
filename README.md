# Wattlas

Interactive atlas of how the world gets its energy. Explore any country's energy mix, electricity generation, oil, gas and coal production and the shift to renewables, with every figure labelled by source and year. Built on Our World in Data and Ember. React + TypeScript, FastAPI, Pandas, Recharts.

![The atlas: a world map of low-carbon electricity in 2024](docs/screenshots/atlas.jpg)

Wattlas is for exploring, not for professional energy analysis. It works from a fixed, versioned copy of public datasets. Each number shows its year and its source, and a gap in the data stays a gap.

## What you can do

| Page | What it shows |
| --- | --- |
| **Atlas** | A world map of one measure at a time: low-carbon power, solar, energy per person, oil production or carbon intensity. Drag the year ruler to go back in time, and click a country to open it. |
| **Country** | One sentence on where the country's power comes from, its key figures, its electricity and total energy mix, how that mix has changed since 1990 (or the first year with data), and its fossil fuel production, CO₂ from fuels and power capacity. Click a year on the chart to see that year's figures. |
| **Compare** | Up to three places on one chart across five measures, then their electricity mixes and a side-by-side table. The choice is kept in the address (`/compare?c=NGA,GHA,ZAF`) so a comparison can be shared. |
| **Transition** | How fast wind and solar are growing, the split between fossil, nuclear and renewable electricity over time, installed solar and wind capacity, and the countries whose low-carbon share has risen most since 2015. It works for the world or any one place. |

![Germany's country page](docs/screenshots/country.jpg)

![Compare: Nigeria, Ghana and South Africa](docs/screenshots/compare.jpg)

![Transition: the world](docs/screenshots/transition.jpg)

![Phone layouts](docs/screenshots/mobile.jpg)

## How the data is handled

Energy statistics are easy to misread, so the app follows a few fixed rules.

- **Measures stay separate.** "Total energy" (primary energy, Energy Institute substitution method), "electricity" (generation), "production" (oil, gas and coal dug out of the ground) and "capacity" (what power plants could produce) are never mixed or swapped. Each has its own label and its own unit.
- **Every figure carries its year and source.** Recent years differ by source: electricity often runs to 2025, total energy to 2024. A figure more than three years behind is marked "older data".
- **Missing stays missing.** A blank in the source is never filled in or drawn as zero. The app says "Not reported" or "No data for 2010, latest 2008" instead. The map hatches countries with no data, so they aren't confused with a real zero.
- **A breakdown is shown only when it is complete.** A mix is drawn only if its parts add up to 100 % (within 2 %). Charts over time keep only the latest unbroken run of complete years, so they never draw a slope across a gap.
- **Some zeros are really blanks.** OWID writes 0 total energy for a few territories it has no figure for, such as Tuvalu and Réunion. A place where people live can't use zero energy, so those zeros are dropped.
- **Units are fixed.** Energy is in TWh so oil, gas, coal and electricity can be compared. Oil and gas production also show an approximate everyday equivalent (1 barrel ≈ 1.7 MWh, 1 billion m³ of gas ≈ 10.4 TWh), marked with "≈".

### Sources

| File | Publisher | Used for |
| --- | --- | --- |
| `owid_energy.csv` | [Our World in Data](https://ourworldindata.org/energy), from the Energy Institute, Ember and the U.S. EIA | energy, electricity, production, population |
| `release_generation_yearly_global.csv` | [Ember](https://ember-energy.org/data/yearly-electricity-data/) | installed capacity (GW) only |
| `owid-co2-data.csv` | [Our World in Data](https://github.com/owid/co2-data), from the Global Carbon Project | CO₂ from coal, oil, gas and flaring |
| `ne_50m_admin_0_countries.geojson` | [Natural Earth](https://www.naturalearthdata.com) | map outlines |

Ember's own file and OWID's copy of Ember can disagree for the latest year, because Ember revises its figures. For Nigeria in 2025, gas is 68.7 % of electricity in OWID and 63.5 % in Ember's newer file. Wattlas uses OWID for generation and Ember only for capacity, so all generation figures come from one release.

## How it is built

```
raw CSVs (pinned by checksum)
   │  backend/pipeline  (Pandas)
   ▼
processed Parquet + world.geojson   ← committed, about 2 MB
   │  backend/app  (FastAPI, read into memory at start)
   ▼
JSON API  /api/...
   │  Vite proxy in development
   ▼
frontend  (React, d3-geo map, Recharts charts)
```

- **Pipeline** (`backend/pipeline`). It checks each raw file against a SHA-256 pin, reshapes the wide tables into one long table (`entity_code, year, indicator_id, value`) and runs consistency checks, for example that World's mix adds up and that every country is on the map. It writes compressed Parquet. Builds are deterministic, so the same input always gives byte-identical output.
- **API** (`backend/app`). It loads everything into memory once, which takes about a second. Each response says what was found and what wasn't, using a status of `ok`, `older_data`, `no_data_for_year` or `not_published`.
- **Map**. d3-geo with the Equal Earth projection, which keeps countries' areas true. Outlines are simplified to 0.05° (448 KB, 147 KB gzipped). The colour classes are fixed steps rather than a smooth gradient, so a country can be matched to the legend.
- **Colours**. The eight energy-source colours and the three Compare colours were checked with a colour-vision validator against the dark background, for colour-blind separation, normal-vision separation and contrast. Every coloured mark also has a written label, so colour never carries meaning alone.
- **Speed**. The charting library loads only when a chart page is opened, so the atlas's first load is about 88 KB of gzipped JavaScript.

## Run it locally

You need Python 3.12 or newer and Node 22.12 or newer.

**1. Data and API**, from `backend/`:

```
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

The processed data is committed, so the API runs straight away. To rebuild it from the raw files, put `owid_energy.csv` and `release_generation_yearly_global.csv` in `backend/data/raw/` and run:

```
pip install -r requirements-pipeline.txt
python -m pipeline.fetch
python -m pipeline.build
```

`fetch` downloads the CO₂ file and the map outlines from pinned commits. `build` stops if any file doesn't match its checksum, so a data update is always deliberate.

**2. Frontend**, from `frontend/` in a second terminal:

```
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to the API on port 8000.

## Tests

| Where | Command | What it covers |
| --- | --- | --- |
| `backend/` | `pytest` | 77 tests: raw-file checks, reshaping, the zero-as-blank rule, consistency checks, the map build, every endpoint and its errors, and real-data checks that run when the raw files are present |
| `frontend/` | `npm test` | 36 tests: formatting, colour folding, sentences, chart data (complete years, gaps, label spacing) and whole pages driven through the UI with API answers recorded from the real backend |
| `frontend/` | `npm run lint` and `npm run build` | oxlint and a TypeScript build |

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/meta` | dataset version, sources, indicator catalogue, year ranges |
| `GET /api/entities` | countries, continents and World |
| `GET /api/map?indicator=&year=` | one value per country for the map |
| `GET /api/entities/{code}/profile?year=` | a place's headline figures, energy and electricity mix, production, capacity and emissions |
| `GET /api/entities/{code}/series?indicators=&from=&to=` | yearly series for charts (up to 24 indicators) |
| `GET /api/compare?codes=&year=` | up to three places side by side |
| `GET /api/geo/world` | the world map outline (GeoJSON) |

Errors share one shape: `{"status": "invalid_request" | "not_found", "issues": [{"code", "field", "message"}]}`. Interactive docs are at http://127.0.0.1:8000/docs while the API is running.

## Project layout

```
backend/
  pipeline/     raw files → processed data (config, catalog, checks, build)
  app/          FastAPI: store, figures, routes, schemas
  data/raw/     raw downloads (not committed)
  data/processed/  Parquet + world.geojson (committed)
  tests/        pipeline/ and api/
frontend/
  src/pages/    Atlas, Country, Compare, Transition
  src/map/      world map, legend, locator globe
  src/charts/   stacked mix history, line charts, tooltip
  src/lib/      formatting, colours, sentences, routing
  test/         Vitest + Testing Library, fixtures from the real API
docs/screenshots/
```

## Limitations

- The data is a snapshot from December 2026. It doesn't update itself.
- Total energy uses the substitution method, so it isn't the same as final consumption. There is no separate supply-versus-consumption measure in the source.
- Small territories often have no source breakdown of their total energy. Wattlas shows them as not reported rather than guessing.
- On the map, countries are reached with a mouse or touch. Keyboard and screen-reader users can reach every country through search.
- Oil and gas equivalents in barrels and cubic metres are approximate, because energy content varies by crude and by gas field.

## Possible next steps

- Per-sector consumption (transport, industry, homes) where a source publishes it.
- Download the figures behind any chart as CSV.
- A light theme to go with the dark one.

## Licences

Data: Our World in Data, the Energy Institute, Ember and the Global Carbon Project under CC BY 4.0. Natural Earth is in the public domain. Fonts: Newsreader and Archivo, SIL Open Font License.
