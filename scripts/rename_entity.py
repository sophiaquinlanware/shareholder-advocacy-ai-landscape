"""Decisions about an entity's permanent UUID (docs/plans/2026-11-30-entity-jsonld.md).

  python3 scripts/rename_entity.py rename OLD_ID NEW_ID   the entity's id changed: its UUID moves to NEW_ID, OLD_ID is kept as an alias
  python3 scripts/rename_entity.py retire ID              the entity was removed on purpose: its UUID is kept, never reused
  python3 scripts/rename_entity.py revive ID              a retired entity is back, or a former id is in use again for the same entity

Renaming only an entity's label (its display name) needs none of these: the UUID follows the id. The build stops and
names the command to run whenever an id disappears or a former id reappears, so a UUID never changes by accident.
"""

import datetime as dt
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import entity_ids  # noqa: E402


def find(reg, i):
    """The UUID whose current id or alias is i."""
    for u, e in reg["entities"].items():
        if e["id"] == i or i in e.get("aliases", []):
            return u
    return None


def rename(reg, old, new, allow_alias=False):
    u = find(reg, old)
    if u is None:
        raise SystemExit(f"{old} is not in data/entity_ids.json")
    if reg["entities"][u]["id"] != old and not allow_alias:
        raise SystemExit(f"{old} is a former id; the entity's current id is {reg['entities'][u]['id']}. Rename that instead.")
    other = find(reg, new)
    if other not in (None, u):
        raise SystemExit(f"{new} already belongs to another entity ({other})")
    e = reg["entities"][u]
    aliases = [a for a in e.get("aliases", []) if a != new]
    if e["id"] != new and e["id"] not in aliases:
        aliases.append(e["id"])
    e["id"], e["aliases"] = new, aliases
    e.pop("retired", None)
    e.pop("retired_on", None)
    return f"{old} -> {new}: UUID {u} kept; aliases {aliases}"


def retire(reg, i):
    u = find(reg, i)
    if u is None or reg["entities"][u]["id"] != i:
        raise SystemExit(f"{i} is not the current id of any entity")
    reg["entities"][u]["retired"] = True
    reg["entities"][u]["retired_on"] = dt.date.today().isoformat()
    return f"{i}: UUID {u} retired (kept, never reused)"


def revive(reg, i):
    u = find(reg, i)
    if u is None:
        raise SystemExit(f"{i} is not in data/entity_ids.json")
    e = reg["entities"][u]
    if e["id"] != i:  # a former id is back for the same entity: rename back to it
        return rename(reg, e["id"], i, allow_alias=True)
    e.pop("retired", None)
    e.pop("retired_on", None)
    return f"{i}: UUID {u} active again"


def main(argv=None):
    a = sys.argv[1:] if argv is None else argv
    reg = entity_ids.load()
    if len(a) == 3 and a[0] == "rename":
        msg = rename(reg, a[1], a[2])
    elif len(a) == 2 and a[0] in ("retire", "revive"):
        msg = (retire if a[0] == "retire" else revive)(reg, a[1])
    elif len(a) == 2:  # the original form: rename_entity.py OLD NEW
        msg = rename(reg, a[0], a[1])
    else:
        raise SystemExit(__doc__)
    entity_ids.index(reg)
    entity_ids.save(reg)
    print(msg)


if __name__ == "__main__":
    main()
