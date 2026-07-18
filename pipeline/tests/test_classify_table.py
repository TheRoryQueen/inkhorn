"""Table-driven tests for the etymology classifier.

Each case is a real English word with its (simplified) kaikki-style
etymology chain, so this table doubles as documentation of the
classification rules in ``xray_pipeline/classify.py``. Chains are
deliberately truncated where the real etymology continues into languages
that would change the outcome under the documented precedence rules; those
truncations are commented.
"""

from typing import Any

import pytest

from xray_pipeline.classify import (
    Classification,
    classify_entry,
    classify_text,
    is_form_of_entry,
    morphology_base,
    steps_from_templates,
)

Expected = tuple[str, int, str] | str | None


def t(name: str, recv: str, src: str, term: str = "") -> dict[str, Any]:
    """One kaikki-style etymology template."""
    args: dict[str, str] = {"1": recv, "2": src}
    if term:
        args["3"] = term
    return {"name": name, "args": args, "expansion": ""}


def e(
    word: str,
    templates: list[dict[str, Any]] | None = None,
    text: str = "",
    pos: str = "noun",
) -> dict[str, Any]:
    """One kaikki-style entry."""
    entry: dict[str, Any] = {"word": word, "pos": pos, "lang_code": "en"}
    if templates is not None:
        entry["etymology_templates"] = templates
    if text:
        entry["etymology_text"] = text
    return entry


# (case_id, entry, expected (origin, era, confidence) | base-string | None)
CASES: list[tuple[str, dict[str, Any], Expected]] = [
    # ---- inherited Old English: en <- enm <- ang, sometimes on to proto ----
    # king < ME kyng < OE cyning
    ("oe-king", e("king", [t("inh", "en", "enm", "kyng"), t("inh", "enm", "ang", "cyning")]),
     ("old_english", 9, "high")),
    # house < ME hous < OE hūs < PWG *hūs (proto ends the chain)
    ("oe-house", e("house", [t("inh", "en", "enm", "hous"), t("inh", "enm", "ang", "hūs"),
                             t("inh", "ang", "gmw-pro", "*hūs")]),
     ("old_english", 9, "high")),
    # water < ME water < OE wæter < PWG < PG (two proto steps)
    ("oe-water", e("water", [t("inh", "en", "enm", "water"), t("inh", "enm", "ang", "wæter"),
                             t("inh", "ang", "gmw-pro", "*watar"),
                             t("inh", "gmw-pro", "gem-pro", "*watōr")]),
     ("old_english", 9, "high")),
    # stone < ME ston < OE stān
    ("oe-stone", e("stone", [t("inh", "en", "enm", "ston"), t("inh", "enm", "ang", "stān")]),
     ("old_english", 9, "high")),
    # night < ME night < OE niht
    ("oe-night", e("night", [t("inh", "en", "enm", "night"), t("inh", "enm", "ang", "niht")]),
     ("old_english", 9, "high")),
    # heart < ME herte < OE heorte
    ("oe-heart", e("heart", [t("inh", "en", "enm", "herte"), t("inh", "enm", "ang", "heorte")]),
     ("old_english", 9, "high")),
    # mother < ME moder < OE mōdor; interleaved cognate template must be ignored
    ("oe-mother-cog-ignored",
     e("mother", [t("inh", "en", "enm", "moder"), t("inh", "enm", "ang", "mōdor"),
                  t("cog", "de", "Mutter")]),
     ("old_english", 9, "high")),
    # gold: chain written without the ME link (inh en <- ang directly)
    ("oe-gold-direct", e("gold", [t("inh", "en", "ang", "gold")]),
     ("old_english", 9, "high")),
    # inh+ template variant
    ("oe-inh-plus", e("word", [t("inh+", "en", "enm", "word"), t("inh", "enm", "ang", "word")]),
     ("old_english", 9, "high")),
    # chain that only reaches Proto-Germanic without naming ang explicitly
    ("oe-proto-only", e("dog", [t("inh", "en", "enm", "dogge"),
                                t("der", "enm", "gem-pro", "*dukkōn")]),
     ("old_english", 9, "high")),

    # ---- Norse borrowings into Middle English (the Danelaw layer) ----
    # sky < ME sky < ON ský
    ("norse-sky", e("sky", [t("inh", "en", "enm", "sky"), t("der", "enm", "non", "ský")]),
     ("norse", 10, "high")),
    # egg < ME egge < ON egg; cognate template interleaved
    ("norse-egg", e("egg", [t("inh", "en", "enm", "egge"), t("bor", "enm", "non", "egg"),
                            t("cog", "da", "æg")]),
     ("norse", 10, "high")),
    # knife < ME knif < ON knífr
    ("norse-knife", e("knife", [t("inh", "en", "enm", "knif"), t("bor", "enm", "non", "knífr")]),
     ("norse", 10, "high")),
    # window < ME windowe < ON vindauga
    ("norse-window", e("window", [t("inh", "en", "enm", "windowe"),
                                  t("bor", "enm", "non", "vindauga")]),
     ("norse", 10, "high")),
    # they < ME þei < ON þeir
    ("norse-they", e("they", [t("inh", "en", "enm", "þei"), t("der", "enm", "non", "þeir")],
                     pos="pron"),
     ("norse", 10, "high")),
    # law < ME lawe < OE lagu < ON *lagu: Norse donor into OE -> era 9
    ("norse-into-oe-law", e("law", [t("inh", "en", "enm", "lawe"), t("inh", "enm", "ang", "lagu"),
                                    t("der", "ang", "non", "lǫg")]),
     ("norse", 9, "high")),

    # ---- Norse borrowed directly into Modern English (antiquarian layer) ----
    # saga: 18th-c. borrowing from ON saga
    ("norse-modern-saga", e("saga", [t("bor", "en", "non", "saga")]),
     ("norse", 19, "high")),
    # berserk < ON berserkr
    ("norse-modern-berserk", e("berserk", [t("bor", "en", "non", "berserkr")]),
     ("norse", 19, "high")),

    # ---- Anglo-Norman (xno): earliest post-Conquest French layer, era 12 ----
    # war < ME werre < AN werre
    ("xno-war", e("war", [t("inh", "en", "enm", "werre"), t("bor", "enm", "xno", "werre")]),
     ("french", 12, "high")),
    # castle < ME castel < AN castel
    ("xno-castle", e("castle", [t("inh", "en", "enm", "castel"),
                                t("bor", "enm", "xno", "castel")]),
     ("french", 12, "high")),
    # beef < ME beef < AN boef < L bovem: Latin BEHIND French does not flip it
    ("xno-beef-latin-stays-french",
     e("beef", [t("inh", "en", "enm", "beef"), t("bor", "enm", "xno", "boef"),
                t("der", "xno", "la", "bovem")]),
     ("french", 12, "high")),
    # cattle < ME catel < AN catel < ML capitale
    ("xno-cattle", e("cattle", [t("inh", "en", "enm", "catel"), t("bor", "enm", "xno", "catel"),
                                t("der", "xno", "la", "capitāle")]),
     ("french", 12, "high")),
    # catch < ME cacchen < AN cachier < VL *captiare
    ("xno-catch", e("catch", [t("inh", "en", "enm", "cacchen"),
                              t("bor", "enm", "xno", "cachier"),
                              t("der", "xno", "la", "captiāre")], pos="verb"),
     ("french", 12, "high")),

    # ---- Old French (fro): the main medieval layer, era 13 ----
    # flower < ME flour < OF flor (real chain continues to L flōrem; truncated
    # deliberately — Latin behind French would not flip it anyway)
    ("fro-flower", e("flower", [t("inh", "en", "enm", "flour"),
                                t("bor", "enm", "fro", "flor"),
                                t("der", "fro", "la", "flōrem")]),
     ("french", 13, "high")),
    # city < ME citee < OF cité < L cīvitātem
    ("fro-city", e("city", [t("inh", "en", "enm", "citee"), t("bor", "enm", "fro", "cité"),
                            t("der", "fro", "la", "cīvitātem")]),
     ("french", 13, "high")),
    # journey < ME journee < OF jornee
    ("fro-journey", e("journey", [t("inh", "en", "enm", "journee"),
                                  t("bor", "enm", "fro", "jornee")]),
     ("french", 13, "high")),
    # mountain < ME mountaine < OF montaigne
    ("fro-mountain", e("mountain", [t("inh", "en", "enm", "mountaine"),
                                    t("bor", "enm", "fro", "montaigne")]),
     ("french", 13, "high")),
    # courage < ME corage < OF corage
    ("fro-courage", e("courage", [t("inh", "en", "enm", "corage"),
                                  t("bor", "enm", "fro", "corage")]),
     ("french", 13, "high")),
    # prison < ME prisoun < OF prison < L prēnsiōnem
    ("fro-prison", e("prison", [t("inh", "en", "enm", "prisoun"),
                                t("bor", "enm", "fro", "prison"),
                                t("der", "fro", "la", "prēnsiōnem")]),
     ("french", 13, "high")),

    # ---- Middle French (frm), era 15 ----
    # portrait < MF portrait
    ("frm-portrait", e("portrait", [t("bor", "en", "frm", "portrait")]),
     ("french", 15, "high")),
    # moustache < MF moustache (real chain continues via Italian to Greek
    # mústax — truncated deliberately; with it the word would classify greek)
    ("frm-moustache", e("moustache", [t("bor", "en", "frm", "moustache")]),
     ("french", 15, "high")),

    # ---- Modern French (fr), era 17 ----
    # garage < F garage
    ("fr-garage", e("garage", [t("bor", "en", "fr", "garage")]),
     ("french", 17, "high")),
    # ballet < F ballet (real chain continues to Italian balletto — truncated
    # deliberately; Italian in the chain would classify other)
    ("fr-ballet", e("ballet", [t("bor", "en", "fr", "ballet")]),
     ("french", 17, "high")),
    # champagne < F champagne
    ("fr-champagne", e("champagne", [t("bor", "en", "fr", "champagne")]),
     ("french", 17, "high")),

    # ---- Latin borrowed into Middle English, era 14 ----
    # conclude < ME concluden < L conclūdere
    ("la-enm-conclude", e("conclude", [t("inh", "en", "enm", "concluden"),
                                       t("bor", "enm", "la", "conclūdere")], pos="verb"),
     ("latin", 14, "high")),
    # picture < ME picture < L pictūra
    ("la-enm-picture", e("picture", [t("inh", "en", "enm", "picture"),
                                     t("bor", "enm", "la", "pictūra")]),
     ("latin", 14, "high")),
    # describe < ME describen < L dēscrībere
    ("la-enm-describe", e("describe", [t("inh", "en", "enm", "describen"),
                                       t("der", "enm", "la", "dēscrībere")], pos="verb"),
     ("latin", 14, "high")),
    # solar < ME solar < L sōlāris
    ("la-enm-solar", e("solar", [t("inh", "en", "enm", "solar"),
                                 t("bor", "enm", "la", "sōlāris")], pos="adj"),
     ("latin", 14, "high")),

    # ---- Latin borrowed directly into Modern English, era 16 ----
    # genius < L genius
    ("la-en-genius", e("genius", [t("bor", "en", "la", "genius")]),
     ("latin", 16, "high")),
    # area < L ārea
    ("la-en-area", e("area", [t("bor", "en", "la", "ārea")]),
     ("latin", 16, "high")),
    # census < L cēnsus
    ("la-en-census", e("census", [t("bor", "en", "la", "cēnsus")]),
     ("latin", 16, "high")),
    # veto < L vetō
    ("la-en-veto", e("veto", [t("bor", "en", "la", "vetō")]),
     ("latin", 16, "high")),

    # ---- Latin loans already present in Old English, era 9 ----
    # street < ME strete < OE strǣt < L strāta
    ("la-oe-street", e("street", [t("inh", "en", "enm", "strete"),
                                  t("inh", "enm", "ang", "strǣt"),
                                  t("bor", "ang", "la", "strāta")]),
     ("latin", 9, "high")),
    # cheese < ME chese < OE ċīese < L cāseus
    ("la-oe-cheese", e("cheese", [t("inh", "en", "enm", "chese"),
                                  t("inh", "enm", "ang", "ċīese"),
                                  t("bor", "ang", "la", "cāseus")]),
     ("latin", 9, "high")),

    # ---- Greek via Latin (learned vocabulary): Greek wins, era of the step ----
    # camera < L camera < AGr kamára
    ("grc-via-la-camera", e("camera", [t("bor", "en", "la", "camera"),
                                       t("der", "la", "grc", "καμάρα")]),
     ("greek", 16, "high")),
    # idea < L idea < AGr idéā
    ("grc-via-la-idea", e("idea", [t("bor", "en", "la", "idea"),
                                   t("der", "la", "grc", "ἰδέα")]),
     ("greek", 16, "high")),
    # encyclopedia: learned borrowing (lbor) < NL < AGr
    ("grc-via-la-encyclopedia", e("encyclopedia",
                                  [t("lbor", "en", "la", "encyclopaedia"),
                                   t("der", "la", "grc", "ἐγκύκλιος παιδεία")]),
     ("greek", 16, "high")),

    # ---- Greek via Old French AND Latin: still Greek ----
    # philosophy < ME philosophie < OF filosofie < L philosophia < AGr philosophía
    ("grc-via-fro-la-philosophy",
     e("philosophy", [t("inh", "en", "enm", "philosophie"),
                      t("bor", "enm", "fro", "filosofie"),
                      t("der", "fro", "la", "philosophia"),
                      t("der", "la", "grc", "φιλοσοφία")]),
     ("greek", 13, "high")),  # era 13: entered via Old French in Middle English
    # theology < ME theologie < OF theologie < L theologia < AGr theología
    ("grc-via-fro-la-theology",
     e("theology", [t("inh", "en", "enm", "theologie"),
                    t("bor", "enm", "fro", "theologie"),
                    t("der", "fro", "la", "theologia"),
                    t("der", "la", "grc", "θεολογία")]),
     ("greek", 13, "high")),
    # fantasy < ME fantasie < OF fantasie < L phantasia < AGr phantasíā
    ("grc-via-fro-la-fantasy",
     e("fantasy", [t("inh", "en", "enm", "fantasie"),
                   t("bor", "enm", "fro", "fantasie"),
                   t("der", "fro", "la", "phantasia"),
                   t("der", "la", "grc", "φαντασία")]),
     ("greek", 13, "high")),

    # ---- Greek loans already in Old English ----
    # school < ME scole < OE scōl < L schola < AGr skholḗ -> greek, era 9
    ("grc-via-oe-school", e("school", [t("inh", "en", "enm", "scole"),
                                       t("inh", "enm", "ang", "scōl"),
                                       t("bor", "ang", "la", "schola"),
                                       t("der", "la", "grc", "σχολή")]),
     ("greek", 9, "high")),

    # ---- Greek borrowed directly ----
    # kudos < AGr kûdos
    ("grc-direct-kudos", e("kudos", [t("bor", "en", "grc", "κῦδος")]),
     ("greek", 16, "high")),
    # phobia < AGr phóbos
    ("grc-direct-phobia", e("phobia", [t("bor", "en", "grc", "φόβος")]),
     ("greek", 16, "high")),
    # ouzo < Modern Greek oúzo -> era 19
    ("grc-modern-ouzo", e("ouzo", [t("bor", "en", "el", "ούζο")]),
     ("greek", 19, "high")),

    # ---- exotic ultimate source through French/Latin transmission -> other ----
    # algebra < ME algebre < ML algebra < Ar al-jabr
    ("exotic-algebra", e("algebra", [t("inh", "en", "enm", "algebre"),
                                     t("bor", "enm", "la", "algebra"),
                                     t("der", "la", "ar", "الجبر")]),
     ("other", 14, "high")),
    # sugar < ME sugre < OF sucre < ML succarum < Ar sukkar
    ("exotic-sugar", e("sugar", [t("inh", "en", "enm", "sugre"),
                                 t("bor", "enm", "fro", "sucre"),
                                 t("der", "fro", "la", "succarum"),
                                 t("der", "la", "ar", "سكر")]),
     ("other", 13, "high")),  # era 13: entry step is Old French
    # orange < ME orenge < OF pome orenge < (via Italian/Arabic) — simplified
    ("exotic-orange", e("orange", [t("inh", "en", "enm", "orenge"),
                                   t("bor", "enm", "fro", "orenge"),
                                   t("der", "fro", "ar", "نارنج")]),
     ("other", 13, "high")),
    # coffee < It caffè < Tk kahve < Ar qahwa
    ("exotic-coffee", e("coffee", [t("bor", "en", "it", "caffè"),
                                   t("der", "it", "tr", "kahve"),
                                   t("der", "tr", "ar", "قهوة")]),
     ("other", 17, "high")),

    # ---- exotic direct borrowings -> other ----
    # sushi < Ja sushi
    ("exotic-sushi", e("sushi", [t("bor", "en", "ja", "寿司")]),
     ("other", 17, "high")),
    # bazaar < Fa bāzār
    ("exotic-bazaar", e("bazaar", [t("bor", "en", "fa", "بازار")]),
     ("other", 17, "high")),
    # tomato < Es tomate < Nahuatl tomatl
    ("exotic-tomato", e("tomato", [t("bor", "en", "es", "tomate"),
                                   t("der", "es", "nah", "tomatl")]),
     ("other", 17, "high")),

    # ---- Romance donors other than French -> other ----
    # piano < It piano
    ("romance-piano", e("piano", [t("bor", "en", "it", "piano")]),
     ("other", 17, "high")),
    # mosquito < Es mosquito
    ("romance-mosquito", e("mosquito", [t("bor", "en", "es", "mosquito")]),
     ("other", 17, "high")),
    # ski < Norwegian ski (Norwegian is not Old Norse -> other, not norse)
    ("romance-ski-norwegian", e("ski", [t("bor", "en", "no", "ski")]),
     ("other", 17, "high")),

    # ---- other Germanic donors -> other ----
    # deck < MDu dec
    ("germanic-deck", e("deck", [t("bor", "en", "dum", "dec")]),
     ("other", 17, "high")),
    # yacht < Du jacht
    ("germanic-yacht", e("yacht", [t("bor", "en", "nl", "jacht")]),
     ("other", 17, "high")),
    # trade < MLG trade
    ("germanic-trade", e("trade", [t("bor", "en", "gml", "trade")]),
     ("other", 17, "high")),
    # waltz < G Walzer
    ("germanic-waltz", e("waltz", [t("bor", "en", "de", "Walzer")]),
     ("other", 17, "high")),

    # ---- non-ancestry templates alone give no signal ----
    # only cognate + doublet templates, no text -> None
    ("ignored-cog-doublet-only", e("ward", [t("cog", "is", "non"),
                                            t("doublet", "en", "guard")]),
     None),
    ("ignored-doublet-only", e("shirt", [t("doublet", "en", "skirt")]),
     None),
    # a bor template with no source arg is not a usable step
    ("ignored-missing-source", e("hem", [{"name": "bor", "args": {"1": "en"}}]),
     None),

    # ---- missing etymology entirely ----
    ("missing-etymology", e("glark"),
     None),

    # ---- etymology_text regex fallback: always low confidence ----
    # prose only, Old English
    ("text-oe-loaf", e("loaf", text="From Old English hlāf, of Germanic origin."),
     ("old_english", 9, "low")),
    # prose only, Old Norse
    ("text-norse-ransack", e("ransack", text="From Old Norse rannsaka.", pos="verb"),
     ("norse", 10, "low")),
    # prose only, Latin
    ("text-latin-apex", e("apex", text="From Latin apex."),
     ("latin", 15, "low")),
    # prose only, Old French (French pattern, earliest match wins)
    ("text-french-very", e("very", text="From Old French verai, from Vulgar Latin *vērācus.",
                           pos="adj"),
     ("french", 13, "low")),
    # prose only, unrecognized donor caught by the "borrowed from X" fallback
    ("text-borrowed-tycoon", e("tycoon", text="Borrowed from Japanese 大君 (taikun)."),
     ("other", 16, "low")),

    # ---- English-internal formations return their base word (resolved later) ----
    # happiness = happy + -ness
    ("morph-happiness", e("happiness", [{"name": "suffix",
                                         "args": {"1": "en", "2": "happy", "3": "-ness"}}]),
     "happy"),
    # unhappy = un- + happy
    ("morph-unhappy", e("unhappy", [{"name": "prefix",
                                     "args": {"1": "en", "2": "un-", "3": "happy"}}], pos="adj"),
     "happy"),
    # rainbow = rain + bow
    ("morph-rainbow", e("rainbow", [{"name": "compound",
                                     "args": {"1": "en", "2": "rain", "3": "bow"}}]),
     "rain"),
    # quickly = quick + -ly
    ("morph-quickly", e("quickly", [{"name": "af",
                                     "args": {"1": "en", "2": "quick", "3": "-ly"}}], pos="adv"),
     "quick"),
]


@pytest.mark.parametrize(("case_id", "entry", "expected"),
                         CASES, ids=[c[0] for c in CASES])
def test_classify_entry_table(case_id: str, entry: dict[str, Any], expected: Expected) -> None:
    result = classify_entry(entry)
    if isinstance(expected, tuple):
        assert isinstance(result, Classification), f"{case_id}: got {result!r}"
        assert (result.origin, result.era, result.confidence) == expected
        assert result.method in {"templates", "text"}
    elif expected is None:
        assert result is None, f"{case_id}: expected None, got {result!r}"
    else:
        assert result == expected, f"{case_id}: expected base {expected!r}, got {result!r}"


def test_case_table_is_large_enough() -> None:
    assert len(CASES) >= 60


def test_steps_from_templates_filters_and_preserves_order() -> None:
    templates = [
        t("cog", "de", "Mutter"),  # ignored: cognate
        t("inh", "en", "enm", "hous"),
        {"name": "bor", "args": {"1": "enm"}},  # ignored: no source
        t("bor", "enm", "fro", "flor"),
        t("doublet", "en", "guard"),  # ignored: doublet
        t("der", "fro", "la", "flōrem"),
    ]
    steps = steps_from_templates(templates)
    assert [(s.template, s.receiving, s.source) for s in steps] == [
        ("inh", "en", "enm"),
        ("bor", "enm", "fro"),
        ("der", "fro", "la"),
    ]


def test_classify_text_empty_and_unmatched() -> None:
    assert classify_text("") is None
    assert classify_text("Origin unknown.") is None


def test_classify_text_earliest_mention_wins() -> None:
    c = classify_text("From Old French bataille, from Late Latin battuālia.")
    assert c is not None
    assert (c.origin, c.confidence, c.method) == ("french", "low", "text")


def test_morphology_base_requires_english() -> None:
    # a French-internal suffixation is not an English formation
    fr_suffix = [{"name": "suffix", "args": {"1": "fr", "2": "garer", "3": "-age"}}]
    assert morphology_base(fr_suffix) is None
    en_suffix = [{"name": "suffix", "args": {"1": "en", "2": "happy", "3": "-ness"}}]
    assert morphology_base(en_suffix) == "happy"


def test_morphology_base_skips_affix_parts() -> None:
    en_prefix = [{"name": "prefix", "args": {"1": "en", "2": "un-", "3": "happy"}}]
    assert morphology_base(en_prefix) == "happy"


def test_is_form_of_entry() -> None:
    assert is_form_of_entry({"senses": [{"form_of": [{"word": "run"}]}]}) is True
    assert is_form_of_entry({"senses": [{"alt_of": [{"word": "colour"}]}]}) is True
    mixed = {"senses": [{"form_of": [{"word": "run"}]}, {"glosses": ["x"]}]}
    assert is_form_of_entry(mixed) is False
    assert is_form_of_entry({"senses": []}) is False
    assert is_form_of_entry({}) is False
