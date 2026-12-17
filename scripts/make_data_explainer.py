"""Writes docs/data-explainer/how-the-data-works.html: one offline page that walks through how the data is collected,
sorted, named, connected and read, using the real records. Published at /how-the-data-works.html (scripts/build.mjs copies it); rerun after data/graph.json changes.

Usage: python3 scripts/make_data_explainer.py
Words and drawing live in docs/data-explainer/template.html; every record, relation and count comes from data/.
"""
import base64, json, re
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parent.parent; HERE = REPO / "docs" / "data-explainer"
load = lambda f: json.load(open(REPO / "data" / f))
g = load("graph.json"); nodes = g["nodes"]; idx = {n["id"]: i for i, n in enumerate(nodes)}; edges = g["edges"]
reg = load("relations.json"); REL = reg.get("relations", reg)
LABEL = {}
for key, r in REL.items():
    if isinstance(r, dict) and "label" in r:
        for l in [r["label"], *r.get("aliases", [])]: LABEL[l] = key

# Type names and colours: the Stakeholder graph's dark-canvas tokens (styles.css, --gn-*); company pink is lighter so it reads as text.
TYPES = [("person", "Person", "#d4d4d8"), ("investor", "Investor", "#38bdf8"), ("policy", "Policy", "#fb923c"), ("response", "Response", "#a8a29e"), ("proposal", "Proposal", "#ffff1a"),
         ("regulator", "Regulator", "#5eead4"), ("company", "Company", "#ec4899"), ("coalition", "Coalition", "#4ade80"), ("organization", "Organization", "#c084fc"), ("lab", "Frontier lab", "#f87171"), ("public", "Public action", "#c8b89a")]
T = {t: i for i, (t, _, _) in enumerate(TYPES)}
assert {n["type"] for n in nodes} == set(T), "node types changed: update TYPES and HOME in the template"

def host(u):
    m = re.search(r"web\.archive\.org/web/[^/]+/(https?://.*)", u); return urlparse(m.group(1) if m else u).netloc.lower()
GOV = re.compile(r"(^|\.)(gov|gob|gouv|govt|gc|go|mil|parliament|legislation)(\.|$)|europa\.eu$|\.un\.org$|canada\.ca$")
def source(n):
    u = n.get("source_url")
    if not u: return 3
    h = host(u); return 0 if h.endswith("sec.gov") else 1 if GOV.search(h) else 2
SOURCES = [["SEC filings", "records"], ["Government pages", "records"], ["Organizations' pages and news", "records"], ["No page of its own", "records"]]

def strings(x):
    if isinstance(x, dict):
        for k, v in x.items(): yield k; yield from strings(v)
    elif isinstance(x, list):
        for v in x: yield from strings(v)
    elif isinstance(x, str): yield x
FILES = [["people.json", "records"], ["network.json", "records"], ["causality.json", "records"], ["proposals.json", "records"], ["regulators.json", "records"], ["companies.json", "records"], ["stakeholders.json", "records"], ["pathways.json", "records"]]
held = [set(strings(load(f))) for f, _ in FILES]
HOLD = set(strings(load("holdings.json")))
PREFER = {"person": [0], "investor": [1], "coalition": [1], "policy": [2], "response": [2, 6], "public": [2], "regulator": [4], "company": [5], "organization": [6, 1], "lab": [7]}
PJ = load("proposals.json")["proposals"]
def file_of(n):
    if n["type"] == "proposal":  # graph ids can differ from the file's, so match on company, year and result
        assert any((x["company"], str(x["year"]), x.get("support_pct")) == (n["company"], str(n["year"]), n.get("support_pct")) for x in PJ), n["id"]
        return 3
    names = {n["id"], n["label"], n.get("ticker")} - {None, ""}
    for f in PREFER[n["type"]]:
        if names & held[f]: return f
    f = next((f for f, h in enumerate(held) if names & h), None)
    if f is None and names & HOLD: return len(FILES)  # known only from 13F filings: drawn inside the holdings box
    assert f is not None, ("no file holds", n["id"], n["label"]); return f


src = (REPO / "scripts" / "make_data_vault.py").read_text()  # the relation families are defined once, in the vault script
fam_src = src[src.index("FAMILIES = {"):src.index("FAM = {LABEL")]; ns = {}; exec(fam_src, ns); FAMILIES = ns["FAMILIES"]
exec(src[src.index("TYPES = {"):src.index("FAMILIES = {")], ns); WHAT = ns["TYPES"]; assert set(WHAT) == set(T)
fam_of = {LABEL[l]: i for i, (_, ls) in enumerate(FAMILIES.values()) for l in ls}
rels = sorted({LABEL[e["type"]] for e in edges}); ri = {r: i for i, r in enumerate(rels)}

tri = Counter((e_s["type"], LABEL[e["type"]], e_t["type"]) for e in edges for e_s, e_t in [(nodes[idx[e["source"]]], nodes[idx[e["target"]]])])
def onto(a, labels, b, show=None):
    n = sum(tri[(a, LABEL[l], b)] for l in labels); assert n, (a, labels, b); return [T[a], show or labels[0], T[b], n]
ONTOLOGY = [onto("person", ["works at"], "investor"), onto("person", ["works at"], "coalition"), onto("investor", ["member of"], "coalition"), onto("investor", ["lead filer", "co-filer"], "proposal", "filed or co-filed"),
            onto("investor", ["holds shares in"], "company"), onto("proposal", ["proposal at"], "company", "proposal at"), onto("regulator", ["issued"], "policy"), onto("company", ["signed"], "policy"), onto("company", ["acted in"], "response"),
            onto("response", ["responded to"], "policy"), onto("company", ["equity stake"], "lab", "equity stake in"), onto("organization", ["published a critique of"], "company", "critiqued"), onto("organization", ["evaluated"], "lab")]
up = {n["id"]: n["id"] for n in nodes}
def top(x):
    while up[x] != x: up[x] = up[up[x]]; x = up[x]
    return x
for e in edges: up[top(e["source"])] = top(e["target"])
sizes = sorted(Counter(top(i) for i in up).values(), reverse=True); ISLES = [sizes[0], sum(q for q in sizes[1:] if q > 1), sum(q > 1 for q in sizes[1:])]  # main network, records in small groups, number of groups
held_n = len(load("holdings.json")["holdings"]); sup = len(load("value_chain_ties.json")["ties"]); votes = load("fund_votes.json")
extra = sum(file_of(n) == len(FILES) for n in nodes)
tied = {x for e in edges for x in (e["source"], e["target"])}
ICCR = next(n["label"] for n in nodes if n["type"] == "coalition" and "(ICCR)" in n["label"])
EU = next(n["label"] for n in nodes if n["type"] == "policy" and "EU AI Act" in n["label"])
data = {
    "site": "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape", "example": "Trillium Asset Management",
    "types": [{"name": n, "color": c, "what": WHAT[t][1]} for t, n, c in TYPES], "sources": SOURCES, "files": FILES,
    "factFiles": [["holdings.json", f"{held_n} holdings, {extra} more record" + ("" if extra == 1 else "s")], ["value_chain_ties.json", f"{sup} supply ties"], ["fund_votes.json", f"votes by {len(votes['families'])} fund families"]],
    "relations": [[REL[r]["label"], fam_of[r], REL[r].get("definition", "")] for r in rels], "families": [[f, q] for f, (q, _) in FAMILIES.items()], "isles": ISLES, "ruled": sum(1 for r in REL.values() if isinstance(r, dict) and r.get("domain") and r.get("range")), "derived": sum(not e.get("source_url") for e in edges), "relationCount": sum(1 for r in REL.values() if isinstance(r, dict) and "label" in r), "ontology": ONTOLOGY,
    # Wording on screen only, so a relation reads as a sentence; the JSON shown keeps the registry's own label.
    "phrase": {"equity stake": "has an equity stake in", "engaged directly": "engaged directly with", "revenue share/commercial agreement": "has a commercial agreement with", "lead filer": "lead filer of", "co-filer": "co-filer of",
               "exempt solicitation": "filed a letter about", "exempt solicitation for": "filed a letter urging support at", "exempt solicitation against": "filed a letter urging opposition at", "exempt solicitation support": "filed a letter urging support at",
               "supplies chips": "supplies chips to", "distributes models": "distributes models of", "colleague": "colleague of", "research tie": "has a research tie with", "board seat or observer": "has a board seat or observer at", "parent company": "parent company of"},
    "noSource": sum(not n.get("source_url") for n in nodes), "alone": sum(n["id"] not in tied for n in nodes),
    "picks": ["Trillium Asset Management", "Microsoft", "OpenAI", ICCR, EU], "short": {"Trillium Asset Management": "Trillium", ICCR: "ICCR", EU: "EU AI Act"},
    "nodes": [[n["label"], T[n["type"]], source(n), file_of(n), n["uuid"], n.get("source_url") or "", (n.get("description") or "")[:260]] for n in nodes],
    "edges": [[idx[e["source"]], idx[e["target"]], ri[LABEL[e["type"]]], e.get("source_url") or "", e["rel_uuid"]] for e in edges]}
b64 = lambda f: base64.b64encode((REPO / "fonts" / f).read_bytes()).decode()
page = (HERE / "template.html").read_text().replace("__FONT_TEXT__", b64("schibsted-grotesk-latin.woff2")).replace("__FONT_TITLE__", b64("dm-sans-latin.woff2"))
page = page.replace('"__DATA__"', json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
(HERE / "how-the-data-works.html").write_text(page)
print("sources", Counter(SOURCES[source(n)][0] for n in nodes), "| files", Counter((FILES + [["holdings.json"]])[file_of(n)][0] for n in nodes), f"| {len(page) / 1e6:.1f} MB")
