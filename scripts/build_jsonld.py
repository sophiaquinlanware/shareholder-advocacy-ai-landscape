"""One JSON-LD file per entity in the graph (docs/plans/2026-11-30-entity-jsonld.md).

Writes data/context.jsonld (the shared @context), data/entities/<uuid>.jsonld (one per entity, named by its permanent
UUID) and data/entities/index.jsonld (every entity, with its UUID, current id, label and type). Called at the end of
scripts/build_graph.py, so the export always matches data/graph.json.

Vocabulary: the Common Impact Data Standard (CIDS 3.2.1) for organizations and people, W3C ORG for membership,
PROV for sources, schema.org and Dublin Core for common fields, and this site's own namespace (vocab:) for what CIDS
does not cover: shareholder proposals, filings, votes, holdings, policy events, responses and the stakeholder relations.
Each relationship is written as a statement node of its own, so it can carry its source, quote, date and review
status; the entity at the other end is referred to by its UUID-based address, which survives renames.
"""

import json
import re
import shutil
import uuid
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
SITE = "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/"
ENT = SITE + "data/entities/"
VOCAB = SITE + "vocab#"

TYPES = {
    "company": ["cids:Organization", "schema:Corporation"],
    "lab": ["cids:Organization", "vocab:FrontierLab"],
    "coalition": ["cids:Organization", "org:OrganizationalCollaboration"],
    "investor": ["cids:FinancialOrganization"],
    "person": ["cids:Person", "schema:Person"],
    "proposal": ["vocab:ShareholderProposal"],
    "policy": ["vocab:PolicyEvent"],
    "response": ["vocab:Response"],
    "public": ["vocab:PublicEvent"],
    "regulator": ["cids:Organization", "schema:GovernmentOrganization"],
}
ORG_KIND = {
    "standards body": ["cids:StandardsOrganization"],
    "government AI safety institute": ["cids:Organization", "schema:GovernmentOrganization"],
    "industry body": ["cids:Organization"],
}
RELATIONS = {"member of": "org:memberOf", "works at": "schema:worksFor"}
# Node fields that become plain properties; everything else on a node (layout and display helpers) is left out.
SKIP = {"id", "uuid", "type", "label", "layer", "degree", "source_url", "description"}


def camel(s):
    words = re.sub(r"[^A-Za-z0-9 ]+", " ", s).split()
    return words[0].lower() + "".join(w[:1].upper() + w[1:] for w in words[1:]) if words else "related"


def types_for(n):
    if n["type"] == "organization":
        return ORG_KIND.get(n.get("kind"), ["cids:SocialPurposeOrganization"]) + ["vocab:ResearchOrAdvocacyOrganization"]
    return TYPES.get(n["type"], ["vocab:Entity"])


def context(relations, fields):
    ctx = {
        "@version": 1.1,
        "@vocab": VOCAB,
        "cids": "https://ontology.commonapproach.org/cids#",
        "org": "http://www.w3.org/ns/org#",
        "prov": "http://www.w3.org/ns/prov#",
        "schema": "https://schema.org/",
        "dcterms": "http://purl.org/dc/terms/",
        "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
        "xsd": "http://www.w3.org/2001/XMLSchema#",
        "vocab": VOCAB,
        "uuid": "dcterms:identifier",
        "siteId": "vocab:siteId",
        "label": "rdfs:label",
        "description": "dcterms:description",
        "source": {"@id": "prov:wasDerivedFrom", "@type": "@id"},
        "relationships": {"@id": "vocab:relationship", "@container": "@set"},
        "relation": {"@id": "vocab:relation", "@type": "@vocab"},
        "relationLabel": "vocab:relationLabel",
        "subject": {"@id": "vocab:subject", "@type": "@id"},
        "object": {"@id": "vocab:object", "@type": "@id"},
        "quote": "vocab:quote",
        "date": "dcterms:date",
        "basis": "vocab:basis",
        "reviewStatus": "vocab:reviewStatus",
        "note": "rdfs:comment",
        "proposal": {"@id": "vocab:proposal", "@type": "@id"},
    }
    for r in sorted(relations):
        ctx.setdefault(r.split(":")[-1] if ":" in r else r, {"@id": r, "@type": "@id"})
    for f in sorted(fields):
        ctx.setdefault(camel(f), "vocab:" + camel(f))
    return {"@context": ctx}


def write(out):
    nodes = {n["id"]: n for n in out["nodes"]}
    url = lambda nid: ENT + nodes[nid]["uuid"] + ".jsonld"
    # Proposals are referred to elsewhere by their graph id or their SEC record id (sec_id).
    by_site = {nid: nid for nid, n in nodes.items() if n["type"] == "proposal"}
    by_site.update({n["sec_id"]: nid for nid, n in nodes.items() if n["type"] == "proposal" and n.get("sec_id")})
    rel_term = {}
    for e in out["edges"]:
        rel_term.setdefault(e["type"], RELATIONS.get(e["type"], "vocab:" + camel(e["type"])))
    EDGE_EXTRA = ("revenue_share", "deal", "steps", "proposals", "weight", "explanation", "context", "description")
    fields = {k for n in nodes.values() for k in n if k not in SKIP} | set(EDGE_EXTRA)
    ctx = context(set(rel_term.values()), fields)
    (DATA / "context.jsonld").write_text(json.dumps(ctx, indent=1, ensure_ascii=False) + "\n")

    touching = {nid: [] for nid in nodes}
    seen_keys = {}
    for e in out["edges"]:
        if e["source"] not in nodes or e["target"] not in nodes:
            continue
        # The id follows the relationship's full content (ends by UUID, type and every field), so it does not depend
        # on build order; it changes if the relationship itself changes (for example a corrected source). Edges that
        # are identical in every field are numbered, which is order-free because they are indistinguishable.
        key = json.dumps({**{k: v for k, v in e.items() if k not in ("source", "target")},
                          "s": nodes[e["source"]]["uuid"], "t": nodes[e["target"]]["uuid"]}, sort_keys=True, ensure_ascii=False)
        seen_keys[key] = seen_keys.get(key, 0) + 1
        rid = uuid.uuid5(uuid.NAMESPACE_URL, key if seen_keys[key] == 1 else f"{key}|{seen_keys[key]}")
        st = {"@id": f"urn:uuid:{rid}", "@type": "vocab:Relationship", "relation": rel_term[e["type"]], "relationLabel": e["type"],
              "subject": url(e["source"]), "object": url(e["target"])}
        if e.get("source_url"):
            st["source"] = e["source_url"]
        for k, term in (("quote", "quote"), ("date", "date"), ("as_of", "date"), ("basis", "basis"),
                        ("review_status", "reviewStatus"), ("note", "note")):
            if e.get(k) and term not in st:
                st[term] = e[k]
        for k in EDGE_EXTRA:
            if e.get(k) not in (None, "", []):
                st[camel(k)] = e[k]
        touching[e["source"]].append(st)
        if e["target"] != e["source"]:
            touching[e["target"]].append(st)

    folder = DATA / "entities"
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir()
    index = []
    for nid, n in nodes.items():
        doc = {"@context": "../context.jsonld", "@id": url(nid), "@type": types_for(n), "uuid": n["uuid"],
               "siteId": nid, "label": n.get("label")}
        if n.get("description"):
            doc["description"] = n["description"]
        if n.get("source_url"):
            doc["source"] = n["source_url"]
        for k, v in n.items():
            if k not in SKIP and v not in (None, "", []):
                doc[camel(k)] = v
        for item in doc.get("voteHistory") or []:
            target = by_site.get(item.get("proposal_id"))
            if target:
                item["proposal"] = url(target)
        doc["relationships"] = touching[nid]
        (folder / f"{n['uuid']}.jsonld").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
        index.append({"@id": url(nid), "uuid": n["uuid"], "siteId": nid, "label": n.get("label"), "@type": doc["@type"]})
    (folder / "index.jsonld").write_text(json.dumps({"@context": "../context.jsonld", "@graph": index}, indent=1,
                                                    ensure_ascii=False) + "\n")
    return len(index)
