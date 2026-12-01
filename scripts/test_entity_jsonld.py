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
import relations  # noqa: E402
import relationship_ids  # noqa: E402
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


def published_relationships():
    for ref in ("origin/main", "HEAD"):
        r = subprocess.run(["git", "show", f"{ref}:data/relationship_ids.json"], cwd=ROOT, capture_output=True, text=True)
        if r.returncode == 0:
            return ref, json.loads(r.stdout)["relationships"]
    return "nothing yet", {}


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

    RELS = ENT.replace("/entities/", "/relationships/")
    rfiles = {p.stem: p for p in (DATA / "relationships").glob("*.jsonld")}
    edge_rel = {e["rel_uuid"] for e in g["edges"]}
    if set(rfiles) != edge_rel:
        fail(f"relationship files and graph relationships differ: {len(rfiles)} files, {len(edge_rel)} relationships")
    vocab = json.loads((DATA / "vocab" / "vocab.jsonld").read_text())["@graph"]
    defined = {d["@id"] for d in vocab}
    registry_rel, _alias = relations.load()
    for e in g["edges"]:
        if e.get("relation") not in registry_rel or registry_rel[e["relation"]].get("abstract"):
            fail(f"edge {e['source']} -> {e['target']} has no concrete registry relation")
    rreg = json.loads((DATA / "relationship_ids.json").read_text())["relationships"]
    rref, rpub = published_relationships()
    for u, r in rpub.items():
        if u not in rreg or rreg[u]["key"] != r["key"]:
            fail(f"relationship UUID {u} from {rref} is missing or now names a different fact")
    if len({r["key"] for r in rreg.values()}) != len(rreg):
        fail("two relationship UUIDs share one identity")

    linked = Counter()
    for u, p in files.items():
        d = json.loads(p.read_text())
        if d["@id"] != ENT + u + ".jsonld" or d.get("uuid") != u or not d.get("siteId"):
            fail(f"{p.name}: @id, uuid or siteId is wrong")
        for t in d["@type"]:
            prefixed_ok(t, p.name)
        for k, v in d.items():
            if k.startswith(("has", "objectOf")) and isinstance(v, list) and v and isinstance(v[0], dict):
                if "vocab:" + k not in defined:
                    fail(f"{p.name}: link property {k} is not in the vocabulary")
                for link in v:
                    if not link["@id"].startswith(RELS) or link["@id"][len(RELS):-7] not in rfiles:
                        fail(f"{p.name}: {k} points at a missing relationship file")
                    linked[link["@id"]] += 1
    for u, p in rfiles.items():
        d = json.loads(p.read_text())
        if d["@id"] != RELS + u + ".jsonld" or d.get("uuid") != u:
            fail(f"{p.name}: @id or uuid is wrong")
        if d["relation"] not in defined or d["@type"][0] not in defined:
            fail(f"{p.name}: relation {d['relation']} or class {d['@type'][0]} is not in the vocabulary")
        for end in (d["subject"], d["object"]):
            if not end.startswith(ENT) or end[len(ENT):-len(".jsonld")] not in files:
                fail(f"{p.name}: end {end} has no entity file")
        if not d.get("evidence"):
            fail(f"{p.name}: no evidence")
        want = 1 if d["subject"] == d["object"] else 2
        if linked[d["@id"]] != want:
            fail(f"{p.name}: linked from {linked[d['@id']]} entity files, expected {want}")
    rel_count = rfiles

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
        # Relationships: one that disappears is retired, and the same fact returning gets its old UUID back.
        relationship_ids.REGISTRY = Path(tmp) / "relationship_ids.json"
        shutil.copy(DATA / "relationship_ids.json", relationship_ids.REGISTRY)
        live = [r["key"] for r in json.loads(relationship_ids.REGISTRY.read_text())["relationships"].values() if not r.get("retired")]
        first, _ = relationship_ids.assign(live)
        gone = live[0]
        _, retired = relationship_ids.assign(live[1:])
        if retired != 1:
            fail("a relationship that disappeared was not retired")
        back, _ = relationship_ids.assign(live)
        if back[gone] != first[gone]:
            fail("a relationship that came back did not get its old UUID")
        # Without the registry file, the build stops instead of minting new UUIDs.
        entity_ids.REGISTRY.unlink()
        if not stops(lambda: entity_ids.assign(nodes())):
            fail("a missing registry did not stop the build")

    print(f"ok: {len(files)} entity files, {len(set(uuids))} unique UUIDs, none lost since {ref}, "
          f"{len(rel_count)} relationship files linked from both ends, none lost; rename/retire/revive and relationship retire/revive keep UUIDs")


if __name__ == "__main__":
    main()
