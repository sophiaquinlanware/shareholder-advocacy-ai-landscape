"""Permanent UUIDs for relationships (docs/plans/2026-11-30-relation-registry.md, revision 1).

A relationship's identity is fixed: subject UUID, relation key, object UUID, and its date (date, else as_of, else
year, else none). It never depends on which other edges exist. Edges that share that identity are one fact from
several sources and become one relationship. A relationship keeps its UUID through corrections to its quote, note,
source or wording; a different date is a different (dated) fact. A relationship that disappears is retired
automatically (relationships such as quarterly holdings come and go); its UUID is kept and never reused, and comes
back only if the very same fact (the same full identity) returns. The registry, data/relationship_ids.json, only grows.
"""

import datetime as dt
import json
import os
import uuid
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
REGISTRY = DATA / "relationship_ids.json"
ABOUT = ("Permanent identifiers for relationships in data/graph.json. Identity = subject UUID | relation key | object "
         "UUID | date. A UUID is never changed or reused; relationships no longer in the data are kept as retired and "
         "come back with the same UUID only if the same fact returns. Maintained by scripts/build_graph.py.")


def norm_date(e):
    for k in ("date", "as_of", "year"):
        if e.get(k) not in (None, ""):
            return str(e[k])
    return ""


def identity(subject_uuid, relation_key, object_uuid, date):
    return f"{subject_uuid}|{relation_key}|{object_uuid}|{date}"


def load():
    if REGISTRY.exists():
        reg = json.loads(REGISTRY.read_text())
        if reg.get("relationships") or os.environ.get("RELATIONSHIP_IDS_NEW") == "1":
            return reg
        raise SystemExit("data/relationship_ids.json is empty. Restore it from git (set RELATIONSHIP_IDS_NEW=1 only for a new registry).")
    if os.environ.get("RELATIONSHIP_IDS_NEW") == "1":
        return {"about": ABOUT, "relationships": {}}
    raise SystemExit("data/relationship_ids.json is missing. Restore it from git; minting a new registry would give every "
                     "relationship a new UUID. (Only for a brand-new registry: set RELATIONSHIP_IDS_NEW=1.)")


def save(reg):
    reg["about"] = ABOUT
    reg["relationships"] = dict(sorted(reg["relationships"].items(), key=lambda kv: (kv[1]["key"], kv[0])))
    REGISTRY.write_text(json.dumps(reg, indent=1, ensure_ascii=False) + "\n")


def assign(keys, today=None):
    """keys: the identities present in this build. Returns {identity: uuid}; retires what is gone, revives what returns."""
    today = today or dt.date.today().isoformat()
    reg = load()
    by_key = {}
    for u, r in reg["relationships"].items():
        if r["key"] in by_key:
            raise SystemExit(f"relationship_ids.json: identity {r['key']} has two UUIDs")
        by_key[r["key"]] = u
    out = {}
    for k in sorted(set(keys)):
        u = by_key.get(k)
        if u is None:
            u = str(uuid.uuid4())
            while u in reg["relationships"]:
                u = str(uuid.uuid4())
            reg["relationships"][u] = {"key": k, "first_seen": today}
        else:
            reg["relationships"][u].pop("retired", None)
            reg["relationships"][u].pop("retired_on", None)
        out[k] = u
    live = set(out.values())
    retired = 0
    for u, r in reg["relationships"].items():
        if u not in live and not r.get("retired"):
            r["retired"], r["retired_on"] = True, today
            retired += 1
    save(reg)
    return out, retired
