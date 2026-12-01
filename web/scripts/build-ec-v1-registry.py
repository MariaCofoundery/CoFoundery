#!/usr/bin/env python3
"""Emotionale Kompetenzen v1: Manifest und Fragen-Migration aus der eingefrorenen Quelle bauen.

Quelle:   docs/research/emotionale-kompetenzen/ec-v1-fragen-2026-12-02.json (Wortlaut DE/EN, Fassung 2 vom 01.12.2026)
Ausgabe:  web/docs/emotional-competence-v1.json            (Manifest fuer die App)
          supabase/migrations/20270531121000_emotional_competence_v1_item_seed.sql

Aufruf aus web/:  python3 scripts/build-ec-v1-registry.py          (schreibt)
                  python3 scripts/build-ec-v1-registry.py --check  (vergleicht nur; Tests nutzen das)
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs/research/emotionale-kompetenzen/ec-v1-fragen-2026-12-02.json"
MANIFEST = ROOT / "web/docs/emotional-competence-v1.json"
SEED = ROOT / "supabase/migrations/20270531121000_emotional_competence_v1_item_seed.sql"

EXPECTED = {"WAHR": 6, "REG": 8, "KON": 7, "FB": 8, "REF": 6, "UNS": 4, "VER": 4, "BEL": 4, "QC": 4}
FORMATS = {"most_least", "agreement6", "frequency5", "recent5", "care4"}

src = json.loads(SOURCE.read_text(encoding="utf-8"))
items = {item["key"]: item for item in src["items"]}
# Die Sorgfaltsfrage traegt ihre festen Optionen selbst, damit die Datenbank sie pruefen kann.
for item in items.values():
    if item["format"] == "care4":
        item["options"] = src["formats"]["care4"]["options"]
order = src["item_order"]

# --- Pruefungen: genau die abgestimmte Fassung, nichts stillschweigend anders.
assert len(items) == 51 and sorted(order) == sorted(items), "51 Fragen, jede genau einmal in der Reihenfolge"
counts = {}
for item in items.values():
    counts[item["area"]] = counts.get(item["area"], 0) + 1
    assert item["format"] in FORMATS, item["key"]
    assert item["key"].startswith(item["area"] + "-"), item["key"]
    assert item["prompt"]["de"].strip() and item["prompt"]["en"].strip(), item["key"]
    if item["format"] == "most_least":
        assert [o["id"] for o in item["options"]] == ["A", "B", "C", "D"], item["key"]
        for o in item["options"]:
            assert o["de"].strip() and o["en"].strip() and o["tag"]["de"] and o["tag"]["en"], (item["key"], o["id"])
    if item["format"] == "recent5":
        assert item["area"] == "BEL" and item["report"] == "self_only", item["key"]
    if item["area"] == "BEL":
        assert item["format"] == "recent5", item["key"]
assert counts == EXPECTED, counts
assert sum(1 for i in items.values() if i["format"] == "most_least") == 23
assert items["VER-04"]["did_not_occur"] is False and items["QC-01"]["expected_value"] == 3
bel = [order.index(k) for k in order if k.startswith("BEL-")]
assert bel == list(range(bel[0], bel[0] + 4)) and order[-1] == "QC-04", "Block 8 zusammenhaengend, Sorgfaltsfrage am Ende"

manifest = {
    "instrument_id": src["instrument_id"],
    "assessment_version": src["assessment_version"],
    "item_version": src["item_version"],
    "manifest_version": src["manifest_version"],
    "source": str(SOURCE.relative_to(ROOT)),
    "status": src["status"],
    "counts": {"items": 51, "scenarios": 23, "areas": EXPECTED},
    "strain_block": {"first_position": bel[0], "item_keys": [order[p] for p in bel]},
    "areas": src["areas"],
    "formats": src["formats"],
    "item_order": order,
    "items": [dict(items[k], item_version=src["item_version"], position=p) for p, k in enumerate(order)],
}
manifest_text = json.dumps(manifest, ensure_ascii=False, indent=1) + "\n"

rows = [dict(items[k], item_version=src["item_version"]) for k in order]
seed_text = (
    "-- Emotionale Kompetenzen v1: die 51 Fragen (Fassung 2 vom 01.12.2026), erzeugt von web/scripts/build-ec-v1-registry.py.\n"
    "-- NICHT VON HAND AENDERN. Eine geaenderte Frage ist eine neue Fassung (neue item_version), keine Aenderung dieser Zeilen.\n"
    "begin;\n"
    "insert into public.ec_item_versions(instrument_id,item_key,item_version,position,definition)\n"
    "select 'founder-emotional-competence-v1',item->>'key',item->>'item_version',(ordinality-1)::integer,item\n"
    "from jsonb_array_elements($ec$" + json.dumps(rows, ensure_ascii=False) + "$ec$::jsonb) with ordinality as t(item,ordinality);\n"
    "commit;\n"
)

if "--check" in sys.argv:
    ok = MANIFEST.read_text(encoding="utf-8") == manifest_text and SEED.read_text(encoding="utf-8") == seed_text
    print("ok" if ok else "veraltet: bitte scripts/build-ec-v1-registry.py ausfuehren")
    sys.exit(0 if ok else 1)
MANIFEST.write_text(manifest_text, encoding="utf-8")
SEED.write_text(seed_text, encoding="utf-8")
print("geschrieben:", MANIFEST.relative_to(ROOT), SEED.relative_to(ROOT))
