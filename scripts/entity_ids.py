"""Permanent UUIDs for every entity in the graph (docs/plans/2026-11-30-entity-jsonld.md).

data/entity_ids.json is the registry. An entity gets a random UUID the first time the build sees its id, and keeps it
for good: renaming its label changes nothing, and changing its id is done with scripts/rename_entity.py, which moves
the UUID to the new id and keeps the old id as an alias. An id that disappears is marked retired; its UUID is never
deleted and never given to anything else. The registry only grows.
"""

import datetime as dt
import json
import uuid
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
REGISTRY = DATA / "entity_ids.json"
ABOUT = ("Permanent identifiers for every entity in data/graph.json. Each UUID is fixed for good: renaming an entity "
         "keeps its UUID; changing its id is done with scripts/rename_entity.py, which records the old id under "
         "aliases. Retired entries stay so a UUID is never reused. Maintained by scripts/build_graph.py.")


def load():
    if REGISTRY.exists():
        return json.loads(REGISTRY.read_text())
    return {"about": ABOUT, "entities": {}}


def save(reg):
    reg["about"] = ABOUT
    reg["entities"] = dict(sorted(reg["entities"].items(), key=lambda kv: (kv[1]["id"], kv[0])))
    REGISTRY.write_text(json.dumps(reg, indent=1, ensure_ascii=False) + "\n")


def index(reg):
    """Map every current id and every alias to its UUID; stop if two UUIDs claim the same id."""
    by_id = {}
    for u, e in reg["entities"].items():
        for i in [e["id"], *e.get("aliases", [])]:
            if i in by_id and by_id[i] != u:
                raise SystemExit(f"entity_ids.json: id {i} belongs to two UUIDs ({by_id[i]}, {u})")
            by_id[i] = u
    return by_id


def assign(nodes, today=None):
    """Give every node a 'uuid' field, adding new registry entries and retiring ids that are gone. Returns notes."""
    today = today or dt.date.today().isoformat()
    reg = load()
    before = {u: dict(e) for u, e in reg["entities"].items()}
    by_id = index(reg)
    notes = []
    live = set()
    for n in nodes.values():
        u = by_id.get(n["id"])
        if u is None:
            u = str(uuid.uuid4())
            while u in reg["entities"]:
                u = str(uuid.uuid4())
            reg["entities"][u] = {"id": n["id"], "label": n.get("label"), "type": n.get("type"), "first_seen": today}
            by_id[n["id"]] = u
        if u in live:
            raise SystemExit(f"entity_ids.json: {n['id']} and another node in the graph share UUID {u} (an id and its alias are both present)")
        e = reg["entities"][u]
        if e["id"] != n["id"]:  # the node came back under a former id (an alias): it is still this entity
            e.setdefault("aliases", [])
            if e["id"] not in e["aliases"]:
                e["aliases"].append(e["id"])
            e["aliases"] = [a for a in e["aliases"] if a != n["id"]]
            e["id"] = n["id"]
        e["label"], e["type"] = n.get("label"), n.get("type")
        e.pop("retired", None)
        n["uuid"] = u
        live.add(u)
    for u, e in reg["entities"].items():
        if u not in live and not e.get("retired"):
            e["retired"] = True
            e["retired_on"] = today
            notes.append(f"retired {e['id']} ({u}): no longer in the graph. If it was renamed, run scripts/rename_entity.py.")
    # The registry only grows: no UUID from before may be missing now.
    lost = set(before) - set(reg["entities"])
    if lost:
        raise SystemExit(f"entity_ids.json: UUIDs would be lost: {sorted(lost)[:5]}")
    index(reg)
    save(reg)
    return notes
