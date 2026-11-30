"""Permanent UUIDs for every entity in the graph (docs/plans/2026-11-30-entity-jsonld.md).

data/entity_ids.json is the registry. An entity gets a random UUID the first time the build sees its id, and keeps it
for good: renaming its label changes nothing; changing its id, or removing it, is done with scripts/rename_entity.py
(rename, retire, revive). The build never decides these on its own: an id that disappears, or a new node that uses a
former id, stops the build with what to do. A UUID is never deleted, changed or given to anything else.
"""

import datetime as dt
import json
import os
import uuid
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
REGISTRY = DATA / "entity_ids.json"
ABOUT = ("Permanent identifiers for every entity in data/graph.json. Each UUID is fixed for good: renaming an entity "
         "keeps its UUID; changing its id is done with scripts/rename_entity.py, which records the old id under "
         "aliases. Retired entries stay so a UUID is never reused. Maintained by scripts/build_graph.py.")


def load(allow_new=False):
    if REGISTRY.exists():
        reg = json.loads(REGISTRY.read_text())
        if not reg.get("entities") and not (allow_new or os.environ.get("ENTITY_IDS_NEW") == "1"):
            raise SystemExit("data/entity_ids.json has no entities. Restore it from git; an empty registry would give "
                             "every entity a new UUID. (Only for a brand-new registry: set ENTITY_IDS_NEW=1.)")
        return reg
    if allow_new or os.environ.get("ENTITY_IDS_NEW") == "1":
        return {"about": ABOUT, "entities": {}}
    raise SystemExit("data/entity_ids.json is missing. Restore it from git; minting a new registry would give every "
                     "entity a new UUID. (Only for a brand-new registry: set ENTITY_IDS_NEW=1.)")


def save(reg):
    reg["about"] = ABOUT
    reg["entities"] = dict(sorted(reg["entities"].items(), key=lambda kv: (kv[1]["id"], kv[0])))
    REGISTRY.write_text(json.dumps(reg, indent=1, ensure_ascii=False) + "\n")


def index(reg):
    """Map every active id to its UUID; stop if two UUIDs claim the same id or alias."""
    seen, active = {}, {}
    for u, e in reg["entities"].items():
        for i in [e["id"], *e.get("aliases", [])]:
            if i in seen and seen[i] != u:
                raise SystemExit(f"entity_ids.json: id {i} belongs to two UUIDs ({seen[i]}, {u})")
            seen[i] = u
        if not e.get("retired"):
            active[e["id"]] = u
    return active


def former(reg):
    """Ids that once belonged to a UUID and must not be handed to a new entity: aliases, and ids of retired entries."""
    out = {}
    for u, e in reg["entities"].items():
        for a in e.get("aliases", []):
            out[a] = u
        if e.get("retired"):
            out[e["id"]] = u
    return out


def assign(nodes, today=None):
    """Give every node its permanent 'uuid'. New ids get a new UUID. Anything that could change or reuse a UUID stops
    the build with what to do: an id that disappeared (renamed or removed?) or a new node using a former id."""
    today = today or dt.date.today().isoformat()
    reg = load()
    active, old = index(reg), former(reg)
    problems, live = [], set()
    for n in nodes.values():
        nid = n["id"]
        u = active.get(nid)
        if u is None and nid in old:
            problems.append(f"{nid} was formerly the id of UUID {old[nid]}. If it is that same entity, run "
                            f"`python3 scripts/rename_entity.py revive {nid}`; if not, give the new entity a different id.")
            continue
        if u is None:
            u = str(uuid.uuid4())
            while u in reg["entities"]:
                u = str(uuid.uuid4())
            reg["entities"][u] = {"id": nid, "label": n.get("label"), "type": n.get("type"), "first_seen": today}
            active[nid] = u
        if u in live:
            problems.append(f"{nid}: UUID {u} is already used by another node in this build")
            continue
        e = reg["entities"][u]
        e["label"], e["type"] = n.get("label"), n.get("type")
        n["uuid"] = u
        live.add(u)
    for u, e in reg["entities"].items():
        if u not in live and not e.get("retired"):
            problems.append(f"{e['id']} (UUID {u}) is no longer in the graph. If its id changed, run "
                            f"`python3 scripts/rename_entity.py rename {e['id']} NEW_ID`; if it was removed on purpose, "
                            f"run `python3 scripts/rename_entity.py retire {e['id']}`.")
    if problems:
        raise SystemExit("Permanent UUIDs (data/entity_ids.json) need a decision; nothing was saved:\n  " + "\n  ".join(problems))
    index(reg)
    save(reg)
    return []
