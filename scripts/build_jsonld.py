"""Linked-data export of the graph (docs/plans/2026-11-30-entity-jsonld.md and 2026-11-30-relation-registry.md).

Writes, from data/graph.json and the relation registry (data/relations.json):
  data/vocab/vocab.jsonld, data/vocab/index.html   this site's vocabulary: every relation (owl:ObjectProperty with
                                                   label, definition, parents, inverse, domain/range "includes") and
                                                   every class; terms are hash IRIs under data/vocab/#
  data/context.jsonld                              the shared @context
  data/entities/<uuid>.jsonld                      one file per entity (permanent entity UUID): its properties, the
                                                   plain "shortcut" statements it is the subject of (for example
                                                   memberOf), and links to every relationship node it takes part in
  data/relationships/<uuid>.jsonld                 one file per relationship (permanent relationship UUID), typed by
                                                   its relationship class, with subject, relation, object, date and
                                                   every source and quote behind it (the W3C ORG / PROV qualified
                                                   relation pattern; rdf:reifies in RDF 1.2 is the planned mapping)
  data/entities/index.jsonld                       every entity, with its UUID, current id, label and type
  data/graph.jsonld                                everything in one @graph, so nobody has to crawl the files
Vocabularies reused: the Common Impact Data Standard (CIDS 3.2.1), W3C ORG, PROV-O, schema.org, Dublin Core, SKOS, OWL.
"""

import html
import json
import re
import shutil
from pathlib import Path

import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import linked_data_config as cfg  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "data"
SITE = cfg.SITE
# Where each file lives (always GitHub Pages) and what identifies the thing it describes. Until w3id.org is live,
# the identifier is the file's own address; afterwards it is a permanent w3id.org address that redirects to the file.
ENT_FILE, REL_FILE = SITE + "data/entities/", SITE + "data/relationships/"
if cfg.USE_W3ID:
    if not cfg.W3ID_NAME:
        raise SystemExit("linked_data_config.py: USE_W3ID is True but W3ID_NAME is not set")
    W3ID = f"https://w3id.org/{cfg.W3ID_NAME}/"
    ENT, RELS, VOCAB, ID_SUFFIX = W3ID + "entity/", W3ID + "relationship/", W3ID + "vocab#", ""
else:
    ENT, RELS, VOCAB, ID_SUFFIX = ENT_FILE, REL_FILE, SITE + "data/vocab/#", ".jsonld"

# Entity type -> classes. The first class is used for schema:domainIncludes / rangeIncludes in the vocabulary.
TYPES = {
    "company": ["vocab:Company", "cids:Organization", "schema:Corporation"],
    "lab": ["vocab:FrontierLab", "cids:Organization"],
    "coalition": ["vocab:Coalition", "cids:Organization", "org:OrganizationalCollaboration"],
    "investor": ["cids:FinancialOrganization"],
    "person": ["cids:Person", "schema:Person"],
    "proposal": ["vocab:ShareholderProposal"],
    "policy": ["vocab:PolicyEvent"],
    "response": ["vocab:Response"],
    "public": ["vocab:PublicEvent"],
    "regulator": ["vocab:GovernmentBody", "cids:Organization", "schema:GovernmentOrganization"],
    "organization": ["vocab:ResearchOrAdvocacyOrganization", "cids:SocialPurposeOrganization"],
}
ORG_KIND = {
    "standards body": ["cids:StandardsOrganization"],
    "government AI safety institute": ["schema:GovernmentOrganization"],
}
SITE_CLASSES = {
    "Company": ("company", "A company tracked on the map (listed or private).", ["cids:Organization", "schema:Corporation"]),
    "FrontierLab": ("frontier AI lab", "An organization that develops frontier AI models.", ["cids:Organization"]),
    "Coalition": ("coalition", "A group of investors or organizations acting together.", ["cids:Organization", "org:OrganizationalCollaboration"]),
    "ShareholderProposal": ("shareholder proposal", "A proposal put to a company's shareholders.", []),
    "PolicyEvent": ("policy event", "A law, rule, ruling or government action.", []),
    "Response": ("response", "A report, commitment, statement or action by a company, lab or organization.", []),
    "PublicEvent": ("public event", "A public event recorded on the map.", []),
    "GovernmentBody": ("government body", "A regulator or other government body.", ["cids:Organization", "schema:GovernmentOrganization"]),
    "ResearchOrAdvocacyOrganization": ("research or advocacy organization", "A nonprofit, university centre, institute or standards body working on AI.", ["cids:Organization"]),
    "Relationship": ("relationship", "A qualified relationship: one fact linking a subject to an object, with its date and sources. Planned RDF 1.2 mapping: rdf:reifies.", []),
    "Evidence": ("evidence", "One source behind a relationship, with its quote and review status.", ["prov:Entity"]),
}
SKIP = {"id", "uuid", "type", "label", "layer", "degree", "source_url", "description"}
EDGE_FIELDS = ("revenue_share", "deal", "steps", "proposals", "weight", "explanation", "context", "description",
               "value_usd", "pct_of_portfolio", "strength", "reported_by", "activity", "topic", "members_named",
               "proposal_ids", "derived")


def camel(s):
    words = re.sub(r"[^A-Za-z0-9 ]+", " ", s).split()
    return words[0].lower() + "".join(w[:1].upper() + w[1:] for w in words[1:]) if words else "related"


def types_for(n):
    base = TYPES.get(n["type"], ["vocab:Entity"])
    return base + ORG_KIND.get(n.get("kind"), []) if n["type"] == "organization" else base


def vocabulary(rel):
    """The site's vocabulary as JSON-LD: relations and classes."""
    graph = [{"@id": VOCAB, "@type": "owl:Ontology", "rdfs:label": "Shareholder Advocacy AI Landscape vocabulary",
              "rdfs:comment": "Relations and classes used by this site's data. Generated from data/relations.json."}]
    for name, (label, definition, supers) in SITE_CLASSES.items():
        graph.append({"@id": "vocab:" + name, "@type": "owl:Class", "rdfs:label": label, "skos:definition": definition,
                      **({"rdfs:subClassOf": [{"@id": s} for s in supers]} if supers else {})})
    rel_classes = sorted({r["class"] for r in rel.values() if r.get("class")})
    for c in rel_classes:
        if c not in SITE_CLASSES:
            graph.append({"@id": "vocab:" + c, "@type": "owl:Class",
                          "rdfs:label": re.sub(r"(?<!^)([A-Z])", r" \1", c).lower(),
                          "skos:definition": "A relationship of this kind; see the relations whose relationship class it is.",
                          "rdfs:subClassOf": [{"@id": "vocab:Relationship"}] + ([{"@id": "org:Membership"}] if c == "Membership" else [])})
    graph.append({"@id": "vocab:qualifiedRelationship", "@type": "owl:ObjectProperty", "rdfs:label": "qualified relationship",
                  "skos:definition": "Links an entity to a relationship node it takes part in."})
    for c in rel_classes:
        sup = [{"@id": "vocab:qualifiedRelationship"}] + ([{"@id": "org:hasMembership"}] if c == "Membership" else [])
        graph.append({"@id": "vocab:has" + c, "@type": "owl:ObjectProperty", "rdfs:label": "has " + c.lower(),
                      "skos:definition": f"Links the subject of a {c} relationship to that relationship.",
                      "rdfs:subPropertyOf": sup, "schema:rangeIncludes": {"@id": "vocab:" + c}})
        graph.append({"@id": "vocab:objectOf" + c, "@type": "owl:ObjectProperty", "rdfs:label": "object of " + c.lower(),
                      "skos:definition": f"Links the object of a {c} relationship to that relationship.",
                      "rdfs:subPropertyOf": [{"@id": "vocab:qualifiedRelationship"}], "schema:rangeIncludes": {"@id": "vocab:" + c}})
    for k, r in rel.items():
        t = ["owl:ObjectProperty"] + (["owl:SymmetricProperty"] if r.get("symmetric") else [])
        d = {"@id": "vocab:" + camel(k), "@type": t, "rdfs:label": r["label"], "skos:definition": r.get("definition", ""),
             "vocab:registryKey": k}
        sup = [{"@id": "vocab:" + camel(p)} for p in r.get("parents", [])]
        m = r.get("maps_to") or {}
        if m.get("subproperty"):
            sup.append({"@id": m["subproperty"]})
        if sup:
            d["rdfs:subPropertyOf"] = sup
        if r.get("inverse_of"):
            d["owl:inverseOf"] = {"@id": "vocab:" + camel(r["inverse_of"])}
        elif m.get("inverse"):
            d["owl:inverseOf"] = {"@id": m["inverse"]}
        for side, term in (("domain", "schema:domainIncludes"), ("range", "schema:rangeIncludes")):
            if r.get(side):
                d[term] = [{"@id": TYPES[x][0]} for x in r[side] if x in TYPES]
        if r.get("abstract"):
            d["vocab:abstract"] = True
        if r.get("basis"):
            d["vocab:basis"] = r["basis"]
        if r.get("class"):
            d["vocab:relationshipClass"] = {"@id": "vocab:" + r["class"]}
        graph.append(d)
    return graph


def context(fields):
    ctx = {
        "@version": 1.1, "@vocab": VOCAB,
        "cids": "https://ontology.commonapproach.org/cids#", "org": "http://www.w3.org/ns/org#",
        "prov": "http://www.w3.org/ns/prov#", "schema": "https://schema.org/", "dcterms": "http://purl.org/dc/terms/",
        "rdfs": "http://www.w3.org/2000/01/rdf-schema#", "skos": "http://www.w3.org/2004/02/skos/core#",
        "owl": "http://www.w3.org/2002/07/owl#", "xsd": "http://www.w3.org/2001/XMLSchema#", "vocab": VOCAB,
        "uuid": "dcterms:identifier", "siteId": "vocab:siteId", "label": "rdfs:label", "description": "dcterms:description",
        "source": {"@id": "prov:wasDerivedFrom", "@type": "@id"},
        "relation": {"@id": "vocab:relation", "@type": "@vocab"}, "relationLabel": "vocab:relationLabel",
        "subject": {"@id": "vocab:subject", "@type": "@id"}, "object": {"@id": "vocab:object", "@type": "@id"},
        "evidence": {"@id": "vocab:evidence", "@container": "@set"},
        "quote": "vocab:quote", "date": "dcterms:date", "basis": "vocab:basis", "reviewStatus": "vocab:reviewStatus",
        "note": "rdfs:comment", "proposal": {"@id": "vocab:proposal", "@type": "@id"},
        "subjectOf": {"@id": "schema:subjectOf", "@type": "@id"},
    }
    for f in sorted(fields):
        ctx.setdefault(camel(f), "vocab:" + camel(f))
    return {"@context": ctx}


def vocab_html(graph):
    esc = html.escape
    rows = [d for d in graph if "vocab:registryKey" in d]
    cls = [d for d in graph if d.get("@type") == "owl:Class"]
    parents = lambda d: ", ".join(p["@id"].replace("vocab:", "") for p in d.get("rdfs:subPropertyOf", []))
    body = "".join(f'<tr id="{esc(d["@id"][6:])}"><td><code>{esc(d["@id"][6:])}</code></td><td>{esc(d["rdfs:label"])}</td>'
                   f'<td>{esc(d["skos:definition"])}</td><td>{esc(parents(d))}</td></tr>' for d in rows)
    cbody = "".join(f'<tr id="{esc(d["@id"][6:])}"><td><code>{esc(d["@id"][6:])}</code></td><td>{esc(d["rdfs:label"])}</td>'
                    f'<td>{esc(d.get("skos:definition", ""))}</td></tr>' for d in cls)
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Vocabulary</title><link rel="alternate" type="application/ld+json" href="vocab.jsonld">'
            '<style>body{font:15px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;background:#fff;color:#111}'
            'table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:.3rem .5rem;text-align:left;vertical-align:top}'
            '@media (prefers-color-scheme:dark){body{background:#111;color:#eee}td,th{border-color:#333}}</style></head><body>'
            '<h1>Vocabulary</h1><p>Relations and classes used in this site\'s data, generated from <code>data/relations.json</code>. '
            'Machine-readable: <a href="vocab.jsonld">vocab.jsonld</a>. Each term\'s address is this page followed by <code>#</code> and its name.</p>'
            f'<h2>Relations</h2><table><tr><th>Term</th><th>Label</th><th>Definition</th><th>Broader relations</th></tr>{body}</table>'
            f'<h2>Classes</h2><table><tr><th>Term</th><th>Label</th><th>Definition</th></tr>{cbody}</table></body></html>\n')


def typed_date(v):
    """A date as a typed literal (xsd:date, xsd:gYearMonth or xsd:gYear) so it sorts and compares; other forms stay text."""
    s = str(v)
    for pattern, dtype in ((r"\d{4}-\d{2}-\d{2}", "xsd:date"), (r"\d{4}-\d{2}", "xsd:gYearMonth"), (r"\d{4}", "xsd:gYear")):
        if re.fullmatch(pattern, s):
            return {"@value": s, "@type": dtype}
    return s


def dump(path, obj):
    path.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n")


def write(out, rel):
    nodes = {n["id"]: n for n in out["nodes"]}
    eurl = lambda nid: ENT + nodes[nid]["uuid"] + ID_SUFFIX
    rurl = lambda u: RELS + u + ID_SUFFIX
    by_site = {nid: nid for nid, n in nodes.items() if n["type"] == "proposal"}
    by_site.update({n["sec_id"]: nid for nid, n in nodes.items() if n["type"] == "proposal" and n.get("sec_id")})

    vg = vocabulary(rel)
    (DATA / "vocab").mkdir(exist_ok=True)
    ctx = context({k for n in nodes.values() for k in n if k not in SKIP} | set(EDGE_FIELDS))
    dump(DATA / "vocab" / "vocab.jsonld", {"@context": ctx["@context"], "@graph": vg})
    (DATA / "vocab" / "index.html").write_text(vocab_html(vg))
    dump(DATA / "context.jsonld", ctx)

    # Relationship nodes: edges that share a relationship UUID are one fact; each edge adds a piece of evidence.
    rels, ends = {}, {}
    for e in out["edges"]:
        if e["source"] not in nodes or e["target"] not in nodes:
            continue
        u, r = e["rel_uuid"], rel[e["relation"]]
        d = rels.setdefault(u, {"@id": rurl(u), "@type": ["vocab:" + r["class"], "vocab:Relationship"], "uuid": u,
                                "relation": "vocab:" + camel(e["relation"]), "relationLabel": r["label"],
                                "subject": eurl(e["source"]), "object": eurl(e["target"]), "evidence": []})
        ends[u] = (e["source"], e["target"])
        date = e.get("date") or e.get("as_of") or e.get("year")
        if date and "date" not in d:
            d["date"] = typed_date(date)
        ev = {"@type": "vocab:Evidence"}
        if e.get("source_url"):
            ev["source"] = e["source_url"]
        notes = [f'Recorded in the source data as "{e["type"]}".'] if e["type"] != r["label"] else []
        if e.get("note"):
            notes.append(e["note"])
        if notes:
            ev["note"] = " ".join(notes)
        for k, term in (("quote", "quote"), ("basis", "basis"), ("review_status", "reviewStatus")):
            if e.get(k):
                ev[term] = e[k]
        for k in EDGE_FIELDS:
            if e.get(k) not in (None, "", []):
                ev[camel(k)] = e[k]
        if r.get("basis") and "basis" not in ev:
            ev["basis"] = r["basis"]
        d["evidence"].append(ev)

    for folder in ("entities", "relationships"):
        if (DATA / folder).exists():
            shutil.rmtree(DATA / folder)
        (DATA / folder).mkdir()

    shortcut = {nid: {} for nid in nodes}
    qualified = {nid: {} for nid in nodes}
    for u, d in rels.items():
        s, o = ends[u]
        term = d["relation"].split(":", 1)[1]
        targets = shortcut[s].setdefault(term, [])
        if d["object"] not in targets:
            targets.append(d["object"])
        cls = d["@type"][0].split(":", 1)[1]
        qualified[s].setdefault("has" + cls, []).append(d["@id"])
        if o != s:
            qualified[o].setdefault("objectOf" + cls, []).append(d["@id"])
        dump(DATA / "relationships" / f"{u}.jsonld", {"@context": "../context.jsonld", **d,
             **({"subjectOf": REL_FILE + u + ".jsonld"} if cfg.USE_W3ID else {})})

    everything, index = [], []
    for nid, n in nodes.items():
        doc = {"@context": "../context.jsonld", "@id": eurl(nid), "@type": types_for(n), "uuid": n["uuid"],
               "siteId": nid, "label": n.get("label")}
        if cfg.USE_W3ID:  # the thing and the document about it have different addresses
            doc["subjectOf"] = ENT_FILE + n["uuid"] + ".jsonld"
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
                item["proposal"] = eurl(target)
        for term, objs in sorted(shortcut[nid].items()):
            doc[term] = [{"@id": o} for o in objs]
        for link, ids in sorted(qualified[nid].items()):
            doc[link] = [{"@id": i} for i in sorted(set(ids))]
        dump(DATA / "entities" / f"{n['uuid']}.jsonld", doc)
        everything.append({k: v for k, v in doc.items() if k != "@context"})
        index.append({"@id": eurl(nid), "uuid": n["uuid"], "siteId": nid, "label": n.get("label"), "@type": doc["@type"]})
    dump(DATA / "entities" / "index.jsonld", {"@context": "../context.jsonld", "@graph": index})
    everything += list(rels.values())
    (DATA / "graph.jsonld").write_text(json.dumps({"@context": "context.jsonld", "@graph": everything},
                                                  ensure_ascii=False, separators=(",", ":")) + "\n")
    return len(index), len(rels)
