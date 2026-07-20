"""Table-driven tests for attestation-date extraction."""

from __future__ import annotations

import pytest

from xray_pipeline.classify import attestation_era

CASES: list[tuple[str, str, int | None]] = [
    ("plain year", "Verbal form first appears c. 1962 in the Times.", 20),
    ("attested since", "Attested since 1913 (OED).", 20),
    ("attested from", "Attested from 1598.", 16),
    ("as early as", "Attested as early as 1824.", 19),
    ("coined in", "Coined in 1938 by Otto Frisch.", 20),
    ("coined by ... in", "Coined by Thomas More in 1516.", 16),
    ("first recorded", "First recorded in 1697.", 17),
    ("first used", "First used in the 1830s.", 19),
    ("first known use", "First known use in 1755.", 18),
    ("spelled century", "First attested in the 14th century.", 14),
    ("attested century", "Attested since the 16th century.", 16),
    ("dating from", "Dating from 1066 as a surname element.", 11),
    ("earliest of several", "First attested in 1900; coined in 1885.", 19),
    # anchored: incidental years must NOT match
    ("norman invasion", "In 1066 the Normans invaded England.", None),
    ("bare year", "The word resembles a 1950 coinage.", None),
    ("publication year", "See the 1898 edition of the dictionary.", None),
    ("no text", "", None),
    ("no date", "From Middle English, from Old French.", None),
    # sentence boundary: anchor and date in different clauses must not match
    ("far apart", "First attested in a poem; the manuscript dates the ink to no era.", None),
]


@pytest.mark.parametrize(("name", "text", "expected"), CASES, ids=[c[0] for c in CASES])
def test_attestation_era(name: str, text: str, expected: int | None) -> None:
    assert attestation_era(text) == expected
