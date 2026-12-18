"""Reading the raw files safely: checksum first, then the columns we rely on."""

import hashlib
from pathlib import Path

import pandas as pd

from .catalog import required_columns
from .config import RAW_FILES, RawFile


class RawDataError(Exception):
    """A raw file is missing, changed, or no longer has the columns we need."""


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def locate(raw_dir: Path, spec: RawFile, verify: bool = True) -> Path:
    path = raw_dir / spec.filename
    if not path.exists():
        raise RawDataError(f"Missing {spec.filename} in {raw_dir}. {spec.how_to_get}")
    if verify:
        actual = sha256_of(path)
        if actual != spec.sha256:
            raise RawDataError(
                f"{spec.filename} is not the pinned version.\n"
                f"  expected {spec.sha256}\n  found    {actual}\n"
                "If this is a deliberate data update, review the new file, then put the new "
                "checksum in pipeline/config.py."
            )
    return path


def read_csv(raw_dir: Path, dataset: str, verify: bool = True) -> pd.DataFrame:
    spec = RAW_FILES[dataset]
    path = locate(raw_dir, spec, verify)
    needed = required_columns(dataset)
    header = pd.read_csv(path, nrows=0).columns
    missing = sorted(needed - set(header))
    if missing:
        raise RawDataError(f"{spec.filename} is missing columns: {', '.join(missing)}")
    return pd.read_csv(path, usecols=sorted(needed), low_memory=False)
