import dataclasses

import pytest

from pipeline import raw
from pipeline.config import RAW_FILES


def test_missing_file_says_how_to_get_it(tmp_path):
    with pytest.raises(raw.RawDataError, match="ourworldindata.org"):
        raw.read_csv(tmp_path, "owid_energy")


def test_changed_file_is_refused(raw_dir):
    with pytest.raises(raw.RawDataError, match="not the pinned version"):
        raw.read_csv(raw_dir, "owid_energy", verify=True)


def test_pinned_file_is_accepted(raw_dir, monkeypatch):
    path = raw_dir / "owid_energy.csv"
    pinned = dataclasses.replace(RAW_FILES["owid_energy"], sha256=raw.sha256_of(path))
    monkeypatch.setitem(RAW_FILES, "owid_energy", pinned)
    assert len(raw.read_csv(raw_dir, "owid_energy", verify=True)) > 0


def test_missing_column_is_named(raw_dir):
    path = raw_dir / "owid_energy.csv"
    text = path.read_text().replace("total_energy_twh", "renamed_column", 1)
    path.write_text(text)
    with pytest.raises(raw.RawDataError, match="total_energy_twh"):
        raw.read_csv(raw_dir, "owid_energy", verify=False)


def test_only_needed_columns_are_loaded(raw_dir):
    frame = raw.read_csv(raw_dir, "owid_co2", verify=False)
    assert set(frame.columns) == {"country", "year", "iso_code", "coal_co2", "oil_co2", "gas_co2", "flaring_co2"}
