"""Build the processed dataset: python -m pipeline.build

Reads the pinned raw files from data/raw, checks them, and writes to data/processed:
  entities.parquet, indicators.parquet, sources.parquet, observations.parquet,
  world.geojson and manifest.json.
Only data/processed is committed to git. The outputs are byte-for-byte the same on
every run with the same inputs, so rebuilding never creates a git change by itself.
"""

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

import pandas as pd

from . import checks, reshape
from .catalog import ENERGY_MIX_REQUIRED, INDICATORS, SOURCES
from .config import (DATASET_VERSION, MAP_COORD_DECIMALS, MAP_SIMPLIFY_DEGREES, PROCESSED_DIR, RAW_DIR,
                     RAW_FILES)
from .entities import add_codes, build_entities
from .geo import build_outline
from .raw import RawDataError, locate, read_csv, sha256_of


class BuildFailed(Exception):
    pass


def _write_parquet(frame: pd.DataFrame, path: Path) -> None:
    frame.to_parquet(path, engine="pyarrow", compression="zstd", compression_level=19, index=False)


def _entities_with_complete_mix(observations: pd.DataFrame) -> set[str]:
    """Places with a complete energy mix in at least one year. Nuclear is reported
    as zero for many countries without a breakdown, so one share alone does not
    mean the mix is published."""
    mix = observations[observations["indicator_id"].isin(ENERGY_MIX_REQUIRED)]
    per_year = mix.groupby(["entity_code", "year"])["indicator_id"].nunique()
    return set(per_year[per_year == len(ENERGY_MIX_REQUIRED)].index.get_level_values("entity_code"))


def build(raw_dir: Path = RAW_DIR, out_dir: Path = PROCESSED_DIR, verify: bool = True) -> dict:
    energy = read_csv(raw_dir, "owid_energy", verify)
    co2 = read_csv(raw_dir, "owid_co2", verify)
    ember = read_csv(raw_dir, "ember_yearly", verify)
    outline_path = locate(raw_dir, RAW_FILES["natural_earth"], verify)

    outline, continents = build_outline(outline_path, MAP_SIMPLIFY_DEGREES, MAP_COORD_DECIMALS)
    entities = build_entities(add_codes(energy), continents)
    codes = set(entities["code"])

    observations = reshape.combine(
        [reshape.owid_energy_long(energy), reshape.owid_co2_long(co2), reshape.ember_capacity_long(ember)],
        codes,
    )
    entities["has_energy_mix"] = entities["code"].isin(_entities_with_complete_mix(observations))

    results = checks.run_all(observations, entities)
    errors = [c for c in results if c.status == "error"]
    if errors:
        raise BuildFailed("; ".join(f"{c.name}: {c.detail}" for c in errors))

    indicators = pd.DataFrame([
        {k: v for k, v in asdict(i).items() if k not in ("dataset", "column", "signed")}
        | {"raw_file": RAW_FILES[i.dataset].filename, "raw_column": i.column}
        for i in INDICATORS
    ])
    sources = pd.DataFrame([asdict(s) for s in SOURCES.values()])

    out_dir.mkdir(parents=True, exist_ok=True)
    _write_parquet(entities, out_dir / "entities.parquet")
    _write_parquet(indicators, out_dir / "indicators.parquet")
    _write_parquet(sources, out_dir / "sources.parquet")
    _write_parquet(observations, out_dir / "observations.parquet")
    (out_dir / "world.geojson").write_text(json.dumps(outline, separators=(",", ":")), encoding="utf-8")

    family = observations["indicator_id"].str.split(".").str[0]
    years = observations.groupby(family)["year"].agg(["min", "max"])
    manifest = {
        "app": "wattlas",
        "dataset_version": DATASET_VERSION,
        "raw_files": [
            {"id": spec.id, "file": spec.filename, "sha256": spec.sha256 if verify else sha256_of(raw_dir / spec.filename),
             "retrieved_on": spec.retrieved_on, "url": spec.url}
            for spec in RAW_FILES.values()
        ],
        "counts": {
            "entities": len(entities),
            "countries": int((entities["kind"] == "country").sum()),
            "countries_with_energy_mix": int((entities["has_energy_mix"] & (entities["kind"] == "country")).sum()),
            "indicators": len(indicators),
            "observations": len(observations),
            "map_shapes": sum(1 for f in outline["features"] if f["properties"]["code"]),
        },
        "years": {fam: {"first": int(row["min"]), "last": int(row["max"])} for fam, row in years.iterrows()},
        "checks": [c.as_dict() for c in results],
        "outputs": {
            name: {"bytes": (out_dir / name).stat().st_size, "sha256": sha256_of(out_dir / name)}
            for name in ["entities.parquet", "indicators.parquet", "sources.parquet", "observations.parquet",
                         "world.geojson"]
        },
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return manifest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build Wattlas processed data from the raw files.")
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--out-dir", type=Path, default=PROCESSED_DIR)
    args = parser.parse_args(argv)
    try:
        manifest = build(args.raw_dir, args.out_dir)
    except (RawDataError, BuildFailed) as exc:
        print(f"Build stopped: {exc}", file=sys.stderr)
        return 1
    counts = manifest["counts"]
    print(f"Built {counts['observations']:,} values for {counts['entities']} places "
          f"and {counts['indicators']} indicators.")
    for check in manifest["checks"]:
        print(f"  {check['status']:<8} {check['name']}: {check['detail']}")
    for name, info in manifest["outputs"].items():
        print(f"  {name:<22} {info['bytes'] / 1024:,.0f} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
