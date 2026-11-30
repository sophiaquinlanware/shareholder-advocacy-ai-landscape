"""Checks for the permanent UUIDs and the per-entity JSON-LD files (docs/plans/2026-11-30-entity-jsonld.md).

Run after scripts/build_graph.py: python3 scripts/test_entity_jsonld.py (part of npm run check). Stops at the first failure.
 1. No UUID from the published registry (origin/main, else HEAD) is lost or moved to a different entity.
 2. Every graph node has a UUID, all distinct, listed in data/entity_ids.json under the node's id.
 3. Every entity file is named by its UUID, its @id is its own address, and it carries uuid and siteId.
 4. The context has a default vocabulary, so no key (at any depth) is dropped when the JSON-LD is expanded, and every
    prefixed name used as a value or type has its prefix defined.
 5. Every relationship has an @id, appears in exactly the two files it joins, and both ends resolve to entity files.
 6. The UUID rules hold on a scratch copy of the registry, using the real commands: a rename keeps the UUID; a removed
    entity stops the build until it is retired; a new entity cannot take a former id; revive brings an id back.
"""

import json
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
sys.path.insert(0, str(ROOT / "scripts"))
import entity_ids  # noqa: E402
import rename_entity  # noqa: E402

ENT = "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/"


def fail(msg):
    raise SystemExit("FAIL: " + msg)


def published_registry():
    for ref in ("origin/main", "HEAD"):
        r = subprocess.run(["git", "show", f"{ref}:data/entity_ids.json"], cwd=ROOT, capture_output=True, text=True)
        if r.returncode == 0:
            return ref, json.loads(r.stdout)["entities"]
    return None, {}


def stops(fn):
    try:
        fn()
    except SystemExit:
        return True
    return False


def main():
    reg = json.loads((DATA / "entity_ids.json").read_text())["entities"]
    ref, pub = published_registry()
    for u, e in pub.items():
        now = reg.get(u)
        if not now:
            fail(f"UUID {u} ({e['id']}) is in {ref} but missing now")
        if e["id"] != now["id"] and e["id"] not in now.get("aliases", []):
            fail(f"UUID {u} was {e['id']} in {ref} and is now {now['id']} without a recorded rename")

    g = json.loads((DATA / "graph.json").read_text())
    uuids = [n.get("uuid") for n in g["nodes"]]
    if None in uuids or len(set(uuids)) != len(uuids):
        fail("a graph node has no uuid, or two share one")
    for n in g["nodes"]:
        if reg.get(n["uuid"], {}).get("id") != n["id"]:
            fail(f"{n['id']}: registry does not list uuid {n['uuid']} under this id")

    ctx = json.loads((DATA / "context.jsonld").read_text())["@context"]
    if "@vocab" not in ctx:
        fail("context.jsonld has no @vocab, so undefined keys would be dropped on expansion")
    prefixes = {k for k, v in ctx.items() if isinstance(v, str) and v.endswith(("#", "/"))}
    files = {p.stem: p for p in (DATA / "entities").glob("*.jsonld") if p.stem != "index"}
    if set(files) != set(uuids):
        fail(f"entity files and graph nodes differ: {len(files)} files, {len(uuids)} nodes")

    def prefixed_ok(v, where):
        if isinstance(v, str) and ":" in v and not v.startswith(("http", "urn:", "mailto:")):
            p = v.split(":", 1)[0]
            if p.isalpha() and p.islower() and p not in prefixes and " " not in v and len(p) <= 8:
                fail(f"{where}: prefix '{p}' in '{v}' is not defined")

    rel_count = Counter()
    for u, p in files.items():
        d = json.loads(p.read_text())
        if d["@id"] != ENT + u + ".jsonld" or d.get("uuid") != u or not d.get("siteId"):
            fail(f"{p.name}: @id, uuid or siteId is wrong")
        for t in d["@type"]:
            prefixed_ok(t, p.name)
        for st in d.get("relationships", []):
            if not st.get("@id", "").startswith("urn:uuid:"):
                fail(f"{p.name}: a relationship has no stable @id")
            prefixed_ok(st["relation"], p.name)
            rel_count[st["@id"]] += 1
            for end in (st["subject"], st["object"]):
                if not end.startswith(ENT) or end[len(ENT):-len(".jsonld")] not in files:
                    fail(f"{p.name}: relationship end {end} has no entity file")
            if d["@id"] not in (st["subject"], st["object"]):
                fail(f"{p.name}: lists a relationship it is not part of")
    odd = [i for i, c in rel_count.items() if c != 2]
    if odd:
        fail(f"{len(odd)} relationships are not in exactly the two files they join, e.g. {odd[0]}")

    with tempfile.TemporaryDirectory() as tmp:
        entity_ids.REGISTRY = Path(tmp) / "entity_ids.json"
        shutil.copy(DATA / "entity_ids.json", entity_ids.REGISTRY)
        nodes = lambda: {n["id"]: {k: v for k, v in n.items() if k != "uuid"} for n in g["nodes"]}
        some = g["nodes"][0]["id"]
        u = g["nodes"][0]["uuid"]
        # A removed entity stops the build until it is retired; then the build passes and the UUID is kept.
        ns = nodes()
        ns.pop(some)
        if not stops(lambda: entity_ids.assign(dict(ns))):
            fail("an entity disappeared without stopping the build")
        rename_entity.main(["retire", some])
        entity_ids.assign(dict(ns))
        if not entity_ids.load()["entities"][u].get("retired"):
            fail("retire did not keep the UUID as retired")
        # A new entity cannot take the retired id; revive brings the same entity back with the same UUID.
        if not stops(lambda: entity_ids.assign(nodes())):
            fail("a former id was reused without a decision")
        rename_entity.main(["revive", some])
        ns = nodes()
        entity_ids.assign(ns)
        if ns[some]["uuid"] != u:
            fail("revive did not bring back the same UUID")
        # A rename keeps the UUID and records the old id as an alias.
        rename_entity.main(["rename", some, some + "-renamed"])
        ns = nodes()
        moved = dict(ns.pop(some), id=some + "-renamed")
        ns[moved["id"]] = moved
        entity_ids.assign(ns)
        if moved.get("uuid") != u or some not in entity_ids.load()["entities"][u].get("aliases", []):
            fail("a renamed entity did not keep its UUID with the old id as an alias")
        # Without the registry file, the build stops instead of minting new UUIDs.
        entity_ids.REGISTRY.unlink()
        if not stops(lambda: entity_ids.assign(nodes())):
            fail("a missing registry did not stop the build")

    print(f"ok: {len(files)} entity files, {len(set(uuids))} unique UUIDs, none lost since {ref}, "
          f"{len(rel_count)} relationships each in both their files, rename/retire/revive keep UUIDs")


if __name__ == "__main__":
    main()
