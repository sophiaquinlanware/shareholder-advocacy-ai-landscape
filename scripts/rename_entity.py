"""Change an entity's id while keeping its permanent UUID (docs/plans/2026-11-30-entity-jsonld.md).

Usage: python3 scripts/rename_entity.py OLD_ID NEW_ID

Run this before or after changing the id in the source data files, then rebuild. The UUID moves to NEW_ID and OLD_ID
is kept under "aliases", so links made with the old id or the UUID keep pointing at the same entity. Renaming only an
entity's label (its display name) needs nothing: the UUID follows the id.
"""

import sys

sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent))
import entity_ids  # noqa: E402


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    old, new = sys.argv[1], sys.argv[2]
    reg = entity_ids.load()
    by_id = entity_ids.index(reg)
    if old not in by_id:
        raise SystemExit(f"{old} is not in data/entity_ids.json")
    if new in by_id and by_id[new] != by_id[old]:
        raise SystemExit(f"{new} already belongs to another entity ({by_id[new]})")
    u = by_id[old]
    e = reg["entities"][u]
    aliases = [a for a in e.get("aliases", []) if a != new]
    if e["id"] != new and e["id"] not in aliases:
        aliases.append(e["id"])
    e["id"], e["aliases"] = new, aliases
    e.pop("retired", None)
    e.pop("retired_on", None)
    entity_ids.save(reg)
    print(f"{old} -> {new}: UUID {u} kept; aliases {aliases}")


if __name__ == "__main__":
    main()
