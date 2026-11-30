"""Checks for the permanent UUIDs and the per-entity JSON-LD files (docs/plans/2026-11-30-entity-jsonld.md).

Run: python3 scripts/test_entity_jsonld.py   (after scripts/build_graph.py). Exits non-zero on the first failure.
1. Every graph node has a UUID, all distinct, and every one is in data/entity_ids.json under the node's id.
2. Every entity file is named by its UUID, its @id is its own public address, and it carries uuid and siteId.
3. Every key used in an entity file (and inside its relationship statements) is defined in data/context.jsonld,
   so nothing is dropped silently when the JSON-LD is expanded.
4. Every subject and object address in a relationship points at an entity file that exists.
5. The registry keeps working through a rename: tested on a scratch copy, never on the real registry.
"""

import json
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
sys.path.insert(0, str(ROOT / "scripts"))
import entity_ids  # noqa: E402

ENT = "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/"


def fail(msg):
    raise SystemExit("FAIL: " + msg)


def main():
    g = json.loads((DATA / "graph.json").read_text())
    reg = json.loads((DATA / "entity_ids.json").read_text())["entities"]
    uuids = [n.get("uuid") for n in g["nodes"]]
    if None in uuids:
        fail("a graph node has no uuid")
    if len(set(uuids)) != len(uuids):
        fail("two graph nodes share a uuid")
    for n in g["nodes"]:
        if reg.get(n["uuid"], {}).get("id") != n["id"]:
            fail(f"{n['id']}: registry does not list uuid {n['uuid']} under this id")

    ctx = json.loads((DATA / "context.jsonld").read_text())["@context"]
    files = {p.stem: p for p in (DATA / "entities").glob("*.jsonld") if p.stem != "index"}
    if set(files) != set(uuids):
        fail(f"entity files and graph nodes differ: {len(files)} files, {len(uuids)} nodes")

    def keys_ok(obj, where):
        for k in obj:
            if not k.startswith("@") and k not in ctx:
                fail(f"{where}: key '{k}' is not defined in context.jsonld")

    for u, p in files.items():
        d = json.loads(p.read_text())
        if d["@id"] != ENT + u + ".jsonld" or d.get("uuid") != u or not d.get("siteId"):
            fail(f"{p.name}: @id, uuid or siteId is wrong")
        keys_ok(d, p.name)
        for st in d.get("relationships", []):
            keys_ok(st, p.name + " relationship")
            for end in (st["subject"], st["object"]):
                if not end.startswith(ENT) or end[len(ENT):-len(".jsonld")] not in files:
                    fail(f"{p.name}: relationship end {end} has no entity file")
            if d["@id"] not in (st["subject"], st["object"]):
                fail(f"{p.name}: lists a relationship it is not part of")

    # Rename on a scratch copy: the UUID follows the new id and the old id becomes an alias.
    with tempfile.TemporaryDirectory() as tmp:
        scratch = Path(tmp) / "entity_ids.json"
        shutil.copy(DATA / "entity_ids.json", scratch)
        entity_ids.REGISTRY = scratch
        nodes = {n["id"]: {k: v for k, v in n.items() if k != "uuid"} for n in g["nodes"]}
        some = next(iter(nodes))
        u = reg_u = next(x for x, e in reg.items() if e["id"] == some)
        moved = dict(nodes.pop(some), id=some + "-renamed")
        nodes[moved["id"]] = moved
        regd = entity_ids.load()
        regd["entities"][reg_u]["aliases"] = [some]
        regd["entities"][reg_u]["id"] = moved["id"]
        entity_ids.save(regd)
        entity_ids.assign(nodes)
        if moved.get("uuid") != u:
            fail("a renamed entity did not keep its uuid")
        nodes.pop(moved["id"])
        entity_ids.assign(nodes)
        e = entity_ids.load()["entities"].get(u)
        if not e or not e.get("retired"):
            fail("a removed entity was not kept as retired")

    print(f"ok: {len(files)} entity files, {len(uuids)} unique UUIDs, every key in the context, every reference resolves, rename keeps the UUID")


if __name__ == "__main__":
    main()
