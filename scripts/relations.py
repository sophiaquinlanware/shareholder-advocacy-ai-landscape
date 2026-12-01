"""The relation registry (data/relations.json; docs/plans/2026-11-30-relation-registry.md).

load() reads and checks it: every parent and inverse exists, the parent hierarchy has no cycles, no wording is an alias
of two relations. key_for(wording) maps the wording an edge uses in the source data to its permanent relation key.
"""

import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def load():
    reg = json.loads((DATA / "relations.json").read_text())["relations"]
    alias = {}
    for k, r in reg.items():
        for p in r.get("parents", []):
            if p not in reg:
                raise SystemExit(f"relations.json: {k} has unknown parent {p}")
        if r.get("inverse_of") and r["inverse_of"] not in reg:
            raise SystemExit(f"relations.json: {k} is the inverse of unknown relation {r['inverse_of']}")
        for a in r.get("aliases", []):
            if a in alias:
                raise SystemExit(f"relations.json: wording '{a}' is an alias of both {alias[a]} and {k}")
            alias[a] = k
        if r.get("aliases") and r.get("abstract"):
            raise SystemExit(f"relations.json: {k} is abstract but has aliases")
    ids = DATA / "relationship_ids.json"
    if ids.exists():  # a relation key that permanent relationship UUIDs are built on may never be removed
        used = {r["key"].split("|")[1] for r in json.loads(ids.read_text())["relationships"].values()}
        gone = sorted(used - set(reg))
        if gone:
            raise SystemExit("relations.json: these relation keys are used by permanent relationship UUIDs and can't be "
                             "removed (keep them, or mark them deprecated): " + ", ".join(gone))
    for k in reg:  # no cycles in the parent hierarchy
        seen, todo = set(), list(reg[k].get("parents", []))
        while todo:
            p = todo.pop()
            if p == k:
                raise SystemExit(f"relations.json: {k} is its own ancestor")
            if p not in seen:
                seen.add(p)
                todo += reg[p].get("parents", [])
    return reg, alias


def ancestors(reg, k):
    out, todo = [], list(reg[k].get("parents", []))
    while todo:
        p = todo.pop(0)
        if p not in out:
            out.append(p)
            todo += reg[p].get("parents", [])
    return out
