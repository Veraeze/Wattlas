from pipeline.catalog import INDICATORS, INDICATOR_BY_ID, SOURCES, required_columns

FAMILIES = {"energy", "production", "electricity", "capacity", "emissions", "context"}


def test_ids_are_unique_and_start_with_their_family():
    assert len(INDICATOR_BY_ID) == len(INDICATORS)
    for indicator in INDICATORS:
        assert indicator.family in FAMILIES
        assert indicator.id.split(".")[0] == indicator.family


def test_every_percentage_says_what_it_is_a_share_of():
    for indicator in INDICATORS:
        assert (indicator.unit == "%") == (indicator.base is not None), indicator.id


def test_every_indicator_names_a_known_source():
    assert all(i.source_id in SOURCES for i in INDICATORS)


def test_energy_and_electricity_shares_have_different_bases():
    assert INDICATOR_BY_ID["energy.solar.share"].base != INDICATOR_BY_ID["electricity.solar.share"].base


def test_other_renewables_use_the_columns_that_add_up():
    assert INDICATOR_BY_ID["energy.other_renewables.share"].column.startswith("other_renewables_including_bioenergy")
    assert INDICATOR_BY_ID["electricity.other_renewables.twh"].column.startswith("other_renewables_excluding_bioenergy")


def test_only_net_imports_may_be_negative():
    assert [i.id for i in INDICATORS if i.signed] == ["electricity.net_imports"]


def test_required_columns_cover_every_indicator():
    for dataset in ("owid_energy", "owid_co2"):
        needed = required_columns(dataset)
        assert {i.column for i in INDICATORS if i.dataset == dataset} <= needed
        assert {"country", "year", "iso_code"} <= needed
