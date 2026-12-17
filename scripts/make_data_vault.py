"""Writes docs/data-graph/, an Obsidian vault that explains the site's data as a context graph.

Usage: python3 scripts/make_data_vault.py .
Every count, relation and example is read from data/graph.json and data/relations.json; only the prose is written here.
"""
import datetime, json, shutil, sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote

REPO = Path(sys.argv[1] if len(sys.argv) > 1 else "."); OUT = REPO / "docs" / "data-graph"
SITE = "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape"
TODAY = datetime.date.today().isoformat()
g = json.load(open(REPO / "data/graph.json")); N = {n["id"]: n for n in g["nodes"]}
E = [e for e in g["edges"] if e["source"] in N and e["target"] in N]
reg = json.load(open(REPO / "data/relations.json")); REL = reg.get("relations", reg)
LABEL = {}
for key, r in REL.items():
    if isinstance(r, dict) and "label" in r:
        LABEL[r["label"]] = key
        for a in r.get("aliases", []): LABEL[a] = key

# Groups: marker, folder, colour
G = {"source": ("🟠", "1 Sources", "#e8590c"), "file": ("🔵", "2 Files", "#4f78c4"), "type": ("🟢", "3 Node types", "#2f9e44"),
     "family": ("🟣", "4 Relation families", "#7c4dbd"), "page": ("🟡", "5 Site pages", "#d9a400"),
     "example": ("🔴", "6 Worked example", "#d6336c"), "idea": ("⚪", "7 Ideas", "#868e96")}

TYPES = {
    "company": ("Company", "A public company in the AI value chain, such as Microsoft or Nvidia."),
    "lab": ("Frontier lab", "A developer of frontier AI models, such as OpenAI or Anthropic."),
    "investor": ("Investor", "An asset manager, asset owner, faith-based investor or advocate that files, holds, votes or engages."),
    "proposal": ("Proposal", "One AI shareholder proposal at one company's annual meeting."),
    "person": ("Person", "Someone who leads stewardship or engagement."),
    "policy": ("Policy", "A law, regulation, SEC rule or voluntary framework."),
    "regulator": ("Regulator", "A government body."),
    "coalition": ("Coalition", "A group investors belong to, such as ICCR."),
    "response": ("Response", "What a company, lab or investor did after a policy or event."),
    "organization": ("Organization", "A research, advocacy or standards body."),
    "public": ("Public action", "Public pressure, such as an open letter."),
}
FAMILIES = {  # name -> (question it answers, relation labels)
    "Filing": ("Who asked which company for what?", ["took part in a proposal", "filed", "lead filer", "co-filer", "filed (named in proxy)", "filing representative", "coordinated", "supported", "made the case", "exempt solicitation", "exempt solicitation for", "exempt solicitation against", "exempt solicitation support", "proposal at", "co-filed with", "collaborated with", "addresses the same issue as"]),
    "Engagement": ("Who is talking to whom, outside the ballot?", ["coalition activity at", "has focus company", "focus company of", "lists a member filing at", "made the case at", "announced member filings at", "engaged with", "engaged directly", "wrote to", "joined an investor letter to", "sought engagement"]),
    "Ownership": ("Who holds a stake in whom?", ["has a financial stake in", "holds shares in", "equity stake", "parent company", "board seat or observer"]),
    "AI supply chain": ("Who depends on whom to build and sell AI?", ["AI value chain tie", "supplies chips", "provides compute to", "distributes models", "revenue share/commercial agreement", "manufactures for", "leases capacity to", "supplies power to", "supplies equipment to"]),
    "Government ties": ("Where is government a customer, funder or tester?", ["government business or support tie", "contracted with", "awarded a grant to", "took an equity stake in", "tests models of"]),
    "People and membership": ("Who belongs where?", ["member of", "coalition role", "part of", "professional tie", "works at", "colleague", "co-authored", "co-presented"]),
    "Cause and effect": ("What led to what?", ["influenced", "was influenced by", "led to", "enables", "restricts", "cited by", "responded to", "responded to (proposal)"]),
    "Positions and publications": ("Who said, signed or issued what?", ["took a position on", "publicly supported", "published a critique of", "submitted comments on", "testified at", "helped draft", "signed", "research tie", "evaluated", "announced a partnership with", "authored", "published", "issued", "acted in"]),
}
FAM = {LABEL[l]: f for f, (_, ls) in FAMILIES.items() for l in ls}
missing = [r["label"] for k, r in REL.items() if isinstance(r, dict) and "label" in r and k not in FAM]
assert not missing, f"relations with no family: {missing}"
for e in E: e["_rel"] = LABEL[e["type"]]; e["_fam"] = FAM[e["_rel"]]

SOURCES = {
    "SEC proxy statements": "Form DEF 14A. What is on the ballot, who filed it, and the board's reply.",
    "SEC vote results": "Form 8-K, Item 5.07. Votes for, against and abstaining on each item.",
    "SEC fund votes": "Form N-PX. How each fund voted on each item, filed every August.",
    "SEC holdings": "Form 13F. Which large managers hold which companies, every quarter.",
    "SEC exempt solicitations": "Form PX14A6G. Letters investors file to make the case to other shareholders.",
    "Company filings and releases": "10-K, 10-Q, 20-F and press releases. Stakes, contracts and suppliers.",
    "Organization websites": "Team, member and stewardship pages, published by the organization itself.",
    "Laws and government pages": "The enacted text or the agency's own page.",
}
FILES = {  # file -> (what it holds, node types, sources)
    "proposals.json": ("Each AI proposal: company, filer, status, support.", ["proposal"], ["SEC proxy statements", "SEC vote results"]),
    "network.json": ("Investors and coalitions, and who filed what.", ["investor", "coalition", "proposal"], ["SEC proxy statements", "SEC exempt solicitations", "Organization websites"]),
    "people.json": ("Who leads engagement, and where they work.", ["person"], ["Organization websites"]),
    "holdings.json": ("Which investors hold which companies.", ["investor", "company"], ["SEC holdings"]),
    "fund_votes.json": ("How 13 fund families voted on each proposal.", ["proposal"], ["SEC fund votes"]),
    "pathways.json": ("Companies, labs and the ties between them.", ["company", "lab"], ["Company filings and releases"]),
    "value_chain_ties.json": ("Who supplies chips, compute and power to whom.", ["company"], ["Company filings and releases"]),
    "causality.json": ("Policies, responses, and what led to what.", ["policy", "response", "public"], ["Laws and government pages", "Company filings and releases"]),
    "regulators.json": ("Government bodies and who sits under whom.", ["regulator"], ["Laws and government pages"]),
    "stakeholders.json": ("Research and advocacy groups and their ties.", ["organization"], ["Organization websites", "Laws and government pages"]),
}
PAGES = {  # site tab -> (question, node types it draws)
    "AI value chain": ("Who supplies, funds and controls AI?", ["company", "lab"]),
    "Risks of AI": ("Which risks do proposals and policies cover?", ["policy", "proposal"]),
    "AI governance": ("What rules exist, and what did they cause?", ["policy", "regulator", "response", "public"]),
    "Stakeholders": ("Who is involved, and how are they connected?", ["investor", "coalition", "person", "organization", "company"]),
    "Proposals": ("What was asked, and how did the vote go?", ["proposal", "investor"]),
    "Plan and test": ("What past records bear on a planned engagement?", ["company", "investor", "proposal"]),
}

def fname(group, title): return f"{G[group][0]} {title.replace('/', '-')}"
def link(group, title, text=None, root=False):
    path = quote(G[group][1] + "/" + fname(group, title) + ".md")
    return f"[{text or fname(group, title)}]({'' if root else '../'}{path})"
def write(group, title, body, aliases=()):
    p = OUT / G[group][1] / (fname(group, title) + ".md"); p.parent.mkdir(parents=True, exist_ok=True)
    al = f"aliases: {json.dumps(list(aliases), ensure_ascii=False)}\n" if aliases else ""
    p.write_text(f"---\ntitle: {json.dumps(title)}\ndate: {TODAY}\ntags: [{group}]\n{al}---\n\n# {fname(group, title)}\n\n{body.strip()}\n")

cfg = OUT / ".obsidian"; keep = {f.name: f.read_text() for f in cfg.glob("*.json") if f.name != "workspace.json"} if cfg.exists() else {}
ignore = (OUT / ".gitignore").read_text() if (OUT / ".gitignore").exists() else ""
if OUT.exists(): shutil.rmtree(OUT)
cfg.mkdir(parents=True)
for k, v in keep.items(): (cfg / k).write_text(v)
if ignore: (OUT / ".gitignore").write_text(ignore)

tcount = Counter(n["type"] for n in N.values()); fcount = Counter(e["_fam"] for e in E); rcount = Counter(e["_rel"] for e in E)
tri = Counter((N[e["source"]]["type"], e["type"], N[e["target"]]["type"]) for e in E)
sourced = sum(1 for e in E if e.get("source_url"))
assert {e['type'] for e in E if not e.get('source_url')} <= {'co-filed with'}, 'unsourced edges other than co-filed with: update the note'

for s, what in SOURCES.items():
    write("source", s, f"> [!quote] Primary source\n> {what}\n\n**Read into:** " + ", ".join(link("file", f) for f, v in FILES.items() if s in v[2]))
for f, (what, ts, ss) in FILES.items():
    write("file", f, f"> [!abstract] Data file\n> {what}\n\n**Comes from:** {', '.join(link('source', s) for s in ss)}\n\n**Describes:** {', '.join(link('type', TYPES[t][0]) for t in ts)}\n\n`scripts/build_graph.py` merges it into `graph.json`. Raw file: <{SITE}/data/{f}>")
for t, (title, what) in TYPES.items():
    fams = Counter()
    for e in E:
        if t in (N[e["source"]]["type"], N[e["target"]]["type"]): fams[e["_fam"]] += 1
    rows = [f"| {TYPES[a][0]} | *{r}* | {TYPES[b][0]} | {c:,} |" for (a, r, b), c in tri.most_common() if t in (a, b)][:8]
    top = [f for f, c in fams.most_common() if c >= max(5, 0.04 * sum(fams.values()))]
    write("type", title, f"> [!success] Node type · {tcount[t]:,} in the graph\n> {what}\n\n**Connects through:** {', '.join(link('family', f) for f in top)}\n\n## Most common facts\n\n| From | Relation | To | Edges |\n|---|---|---|---|\n" + "\n".join(rows))
for f, (q, ls) in FAMILIES.items():
    ks = [k for k in dict.fromkeys(LABEL[l] for l in ls)]
    rows = [f"| *{REL[k]['label']}* | {REL[k].get('definition', '')} | {'umbrella' if REL[k].get('abstract') else format(rcount[k], ',')} |" for k in sorted(ks, key=lambda k: -rcount[k])]
    ends = Counter()
    for e in E:
        if e["_fam"] == f: ends[N[e["source"]]["type"]] += 1; ends[N[e["target"]]["type"]] += 1
    write("family", f, f"> [!question] {q}\n> {fcount[f]:,} edges use a relation in this family.\n\n## Relations and their definitions\n\n| Relation | Meaning | Edges |\n|---|---|---|\n" + "\n".join(rows) + "\n\n*Umbrella* relations group narrower ones: a question about the umbrella also finds the narrower facts.\n\n**Mostly joins:** " + ", ".join(link("type", TYPES[t][0]) for t, _ in ends.most_common(3)))
for pg, (q, ts) in PAGES.items():
    write("page", pg, f"> [!example] Page on the site\n> {q}\n\n**Draws on:** {', '.join(link('type', TYPES[t][0]) for t in ts)}\n\nOpen the site: <{SITE}/>")

# Worked example: one investor's public record
INV, PROP, CO = "Trillium Asset Management", "msft-2026-climate-ai-dc", "co-MSFT"
inv = next(i for i, n in N.items() if n["label"] == INV)
def edge(s, t, types): return next(e for e in E if e["source"] == s and e["target"] == t and e["type"] in types)
filed = edge(inv, PROP, ("lead filer",)); at = edge(PROP, CO, ("proposal at",)); holds = edge(inv, CO, ("holds shares in",))
coal = [(e, N[e["target"]]["label"]) for e in E if e["source"] == inv and e["type"] == "member of"]
team = [(e, N[e["source"]]["label"]) for e in E if e["target"] == inv and e["type"] == "works at"]
support = N[PROP]["support_pct"]; ptitle = N[PROP]["label"]
res = next(p for p in json.load(open(REPO / "data/proposals.json"))["proposals"] if p["id"] == PROP or (p["company"] == "MSFT" and p["year"] == 2026 and p.get("support_pct") == support))
src = lambda e: f"[source]({e['source_url']})" if e.get("source_url") else "derived"
write("example", INV, f"> [!tip] Start of the walk\n> One dot in the real graph, with the facts attached to it.\n\n- *lead filer* → {link('example', 'Microsoft 2026 proposal')} ({src(filed)})\n- *holds shares in* → {link('example', 'Microsoft')} ({src(holds)})\n- *member of* → {link('example', 'Its coalitions')}\n- ← *works at* {link('example', 'Its stewardship team')}\n\n**Is a:** {link('type', 'Investor')}")
write("example", "Microsoft 2026 proposal", f"> [!tip] {ptitle}\n> Support: **{support}%** of votes for and against ([8-K vote result]({res['results_url']})).\n\n- *proposal at* → {link('example', 'Microsoft')} ({src(at)})\n\nFund-by-fund votes for this meeting are not in the graph yet: funds report a year of votes each August.\n\n**Is a:** {link('type', 'Proposal')}")
write("example", "Microsoft", f"> [!tip] Where several records meet\n> The proposal and the holding come from different SEC forms, but point to the same company node.\n\n**Is a:** {link('type', 'Company')}")
write("example", "Its coalitions", "> [!tip] One more hop\n\n" + "\n".join(f"- *member of* → {l} ({src(e)})" for e, l in coal) + f"\n\n**Each is a:** {link('type', 'Coalition')}")
write("example", "Its stewardship team", "> [!tip] One more hop\n\n" + "\n".join(f"- {l} *works at* {INV} ({src(e)})" for e, l in team) + f"\n\n**Each is a:** {link('type', 'Person')}")

# Multi-hop question, answered from the graph
filers = defaultdict(set)
for e in E:
    if e["type"] in ("lead filer", "co-filer") and any(x["source"] == e["target"] and x["target"] == CO and x["type"] == "proposal at" for x in E): filers[e["source"]].add(e["target"])
holders = {e["source"] for e in E if e["target"] == CO and e["type"] == "holds shares in"}
iccr = next(i for i, n in N.items() if "(ICCR)" in n["label"] and n["type"] == "coalition")
mem = {e["source"] for e in E if e["target"] == iccr and e["type"] == "member of"}
answer = sorted(N[i]["label"] for i in filers if i in holders and i in mem)

rec_id = json.load(open(REPO / "data/relationship_ids.json"))
def find_rel():
    for p in sorted((REPO / "data/relationships").glob("*.jsonld")):
        d = json.load(open(p))
        if d.get("relationLabel") == "lead filer" and any(filed["source_url"] == v.get("source") for v in d.get("evidence", [])):
            su, ob = (json.load(open(REPO / "data/entities" / d[k].rsplit("/", 1)[1])) for k in ("subject", "object"))
            if su["label"] == INV and ob.get("siteId") == PROP: return p.name, d
    raise SystemExit("no linked-data record for the worked example")
rname, rdoc = find_rel()
write("idea", "Why relationships help", f"""> [!info] In one sentence
> A spreadsheet stores facts in rows. A graph also stores how the facts connect, so you can follow them across sources.

**The question:** which investors filed an AI proposal at Microsoft, *and* hold its shares, *and* belong to ICCR?

| Step | Relation followed | Came from |
|---|---|---|
| 1 | *lead filer* or *co-filer* → proposal → *proposal at* → Microsoft | {link('source', 'SEC proxy statements')} |
| 2 | *holds shares in* → Microsoft | {link('source', 'SEC holdings')} |
| 3 | *member of* → ICCR | {link('source', 'Organization websites')} |

**The answer, from this graph:** {', '.join(answer)}.

Three separate sources, one question. It works because all three point to the same investor and company nodes, under one permanent ID each.

The answer is only as complete as the records: an investor missing here may hold shares that are not in the graph.

**See it on one investor:** {link('example', INV)}
""")
write("idea", "How an agent reads it", f"""> [!info] In one sentence
> An AI agent does not need to interpret the charts: it reads each fact as *subject, relation, object, source*.

The fact "Trillium led the filing of this proposal", as published:

```json
{json.dumps({k: rdoc[k] for k in ('@type', 'relation', 'relationLabel', 'subject', 'object', 'evidence')}, indent=2, ensure_ascii=False)}
```

1. **Look up the IDs.** `subject` and `object` are web addresses; each opens that node's own record.
2. **Look up the meaning.** `relation` points to a definition, so "lead filer" is not left to guesswork.
3. **Follow the next edge** from either end.
4. **Cite the evidence.** The primary document is inside the fact.

**Try it:** [this fact]({SITE}/data/relationships/{rname}) · [the whole graph]({SITE}/data/graph.jsonld) · [the definitions]({SITE}/data/vocab/)

**What it does not have:** a live query service. An agent downloads the files and follows the links itself.

**Standards reused:** schema.org, W3C Organization, W3C PROV (where facts came from) and the Common Impact Data Standard.

**Relations are defined in:** {', '.join(link('family', f) for f in list(FAMILIES)[:3])} and the other families.
""")
write("idea", "Where facts come from", f"""> [!info] In one sentence
> {sourced:,} of {len(E):,} edges carry a link to their source.

The other {len(E) - sourced:,} are all *co-filed with* edges, worked out by rule: two investors who filed the same proposal are joined, and the filings themselves are sourced.

Each kind of fact has one main source: vote results come from the 8-K, fund votes from N-PX, holdings from 13F.

**Starts at:** {', '.join(link('source', s) for s in list(SOURCES)[:4])}
""")

# Canvas maps: boxes and labelled arrows
def canvas(name, nodes, edges): (OUT / f"{name}.canvas").write_text(json.dumps({"nodes": nodes, "edges": edges}, ensure_ascii=False, indent=1))
def box(i, text, x, y, color, w=300, h=130): return {"id": i, "type": "text", "text": text, "x": x, "y": y, "width": w, "height": h, "color": color}
def group(i, label, x, y, w, h, color): return {"id": i, "type": "group", "label": label, "x": x, "y": y, "width": w, "height": h, "color": color}
def arrow(a, fs, b, ts, label, color): return {"id": f"{a}-{b}-{fs}", "fromNode": a, "fromSide": fs, "toNode": b, "toSide": ts, "label": label, "color": color}
def cnt(a, rels, b): 
    c = sum(tri[(a, r, b)] for r in rels); assert c, (a, rels, b); return c
pos = {"regulator": (0, 0), "policy": (440, 0), "response": (880, 0), "public": (1320, 0),
       "organization": (0, 300), "proposal": (440, 300), "company": (880, 300), "lab": (1320, 300),
       "person": (0, 600), "investor": (440, 600), "coalition": (1320, 600)}
nb = [group("g1", "RULES", -30, -30, 1580, 160, G["idea"][2]), group("g2", "ASKS", -30, 270, 1580, 160, G["idea"][2]), group("g3", "SHAREHOLDERS", -30, 570, 1580, 160, G["idea"][2])]
nb += [box(t, f"## 🟢 {TYPES[t][0]}\n**{tcount[t]:,}** in the graph", x, y, G["type"][2], 200, 100) for t, (x, y) in pos.items()]
L = [("regulator", "right", ["issued"], "policy", "left"), ("response", "left", ["responded to"], "policy", "right"), ("company", "top", ["acted in"], "response", "bottom"),
     ("proposal", "right", ["proposal at"], "company", "left"), ("company", "right", ["equity stake"], "lab", "left"), ("investor", "top", ["lead filer", "co-filer"], "proposal", "bottom"),
     ("person", "right", ["works at"], "investor", "left"), ("investor", "right", ["member of"], "coalition", "left"), ("investor", "right", ["holds shares in"], "company", "bottom"),
     ("organization", "top", ["publicly supported"], "policy", "bottom")]
fc = {"Filing": "#7c4dbd"}
canvas("🗺️ 1 Ontology map", nb, [arrow(a, s1, b, s2, f"{' / '.join(r)} ({cnt(a, r, b):,})", "#7c4dbd") for a, s1, r, b, s2 in L])
flow = [("a", f"## 🟠 Sources\nSEC filings, company reports, laws, organizations' own pages", "source"), ("b", f"## 🔵 Data files\nOne main source per kind of fact", "file"),
        ("c", f"## 🟢🟣 Graph\n**{len(N):,}** nodes, **{len(E):,}** edges", "type"), ("d", "## 🟡 Site pages\nPeople read maps, tables and profiles", "page"), ("e", "## ⚪ Linked data\nAgents read subject, relation, object, source", "idea")]
xy = {"a": (0, 110), "b": (420, 110), "c": (770, 110), "d": (1180, -20), "e": (1180, 240)}
canvas("🗺️ 2 How a fact travels", [box(i, t, *xy[i], G[k][2], {"a": 240, "b": 200, "c": 200}.get(i, 280), 170) for i, t, k in flow],
       [arrow("a", "right", "b", "left", "checked", "#868e96"), arrow("b", "right", "c", "left", "merged", "#868e96"), arrow("c", "right", "d", "left", "for people", "#868e96"), arrow("c", "right", "e", "left", "for agents", "#868e96")])
R = G["example"][2]
canvas("🗺️ 3 Trillium example", [
    box("inv", f"## 🔴 {INV}\nInvestor", 500, 260, R, 260, 130), box("prop", f"## 🔴 {ptitle.split(': ')[0]} proposal\n{ptitle.split(': ', 1)[1]}\n\n**{support}% support**", 1020, 0, R, 340, 230),
    box("co", "## 🔴 Microsoft\nCompany", 1070, 460, R, 240, 110), box("team", "## 🔴 Team\n" + "\n".join(f"- {l}" for _, l in team), -160, 0, R, 300, 280),
    box("coal", "## 🔴 Coalitions\n" + "\n".join(f"- {l}" for _, l in coal), -160, 360, R, 400, 250)],
    [arrow("inv", "right", "prop", "left", "lead filer · proxy", "#7c4dbd"), arrow("prop", "bottom", "co", "top", "proposal at", "#7c4dbd"), arrow("inv", "right", "co", "left", "holds shares in · 13F", "#7c4dbd"),
     arrow("team", "right", "inv", "left", "works at · website", "#7c4dbd"), arrow("inv", "left", "coal", "right", "member of", "#7c4dbd")])

(OUT / "Talk-through.md").write_text(f"""---
title: "Talk-through"
date: {TODAY}
tags: [start]
---

# Talk-through

Six steps, about five minutes. Each step names what to show and what to say.

## 1. The idea · open [🗺️ 2 How a fact travels]({quote('🗺️ 2 How a fact travels.canvas')})

> "Every fact starts in a source document, such as an SEC filing. It goes into a data file, and the files merge into one graph. People read it as pages on the site; AI agents read the same facts as linked data."

## 2. The graph · press Cmd+G

> "Each dot is a part of the system, and each colour is a group. Follow one path: the *SEC vote results* (orange) are read into *proposals.json* (blue), which describes a *Proposal* (green). *Filing* (purple) is the kind of relationship that ties a proposal to an *Investor* and a *Company*. The *Proposals* page (yellow) is where you see it."

Hover over a dot to light up only what it touches. Good ones to hover: **Investor**, **Filing**, **Trillium Asset Management**.

## 3. The ontology · open [🗺️ 1 Ontology map]({quote('🗺️ 1 Ontology map.canvas')})

> "An ontology is the agreed list of what things exist and how they can relate. Here that is {len(TYPES)} kinds of thing, the nodes, and {sum(1 for r in REL.values() if isinstance(r, dict) and 'label' in r)} defined relations, the edges. Read any arrow as a sentence: *investor, holds shares in, company*."

## 4. One investor's record · open [🗺️ 3 Trillium example]({quote('🗺️ 3 Trillium example.canvas')})

> "Here is Trillium. The proposal comes from the proxy, the result from an 8-K, the holding from a 13F, the team from the firm's website. Separate documents, joined because they point to the same IDs."

## 5. Why relationships help · open {link('idea', 'Why relationships help', root=True)}

> "I can ask who filed at Microsoft, holds the stock and belongs to ICCR. No single filing answers that. The graph does, because it follows the relationships."

## 6. Why agents can read it · open {link('idea', 'How an agent reads it', root=True)}

> "Each fact is a small sentence with an ID, a definition and a source. An agent can follow it and cite it, instead of guessing from a web page."

## If they ask

- **Is there a database?** No. The data is files under version control, so every change is dated and can be traced.
- **How current is it?** SEC vote results and new filings are checked weekly. Holdings, people and lab ties are reviewed on slower cycles.
- **What is missing?** Direct dialogue is only here when an investor publishes it, and fund votes cover 13 fund families.
- **Does it recommend votes?** No. It records what happened.

Back to [Start here]({quote('Start here.md')}).
""")
def listing(group_key, titles): return "\n".join(f"- {link(group_key, t, root=True)}" for t in titles)
(OUT / "Start here.md").write_text(f"""---
title: "Start here"
date: {TODAY}
tags: [start]
---

# Start here

The tracker's data is a **context graph**: {len(N):,} nodes joined by {len(E):,} edges, each edge a defined relation.

**Presenting?** Open the [Talk-through]({quote('Talk-through.md')}).

| Map | Shows |
|---|---|
| [🗺️ 1 Ontology map]({quote('🗺️ 1 Ontology map.canvas')}) | The kinds of thing and how they relate |
| [🗺️ 2 How a fact travels]({quote('🗺️ 2 How a fact travels.canvas')}) | From a filing to a page or an agent |
| [🗺️ 3 Trillium example]({quote('🗺️ 3 Trillium example.canvas')}) | One investor's public record |

## What the colours mean

| Marker | Group |
|---|---|
| 🟠 | **Source**: the original document |
| 🔵 | **File**: where the fact is stored |
| 🟢 | **Node type**: a kind of thing |
| 🟣 | **Relation family**: how things connect |
| 🟡 | **Site page**: where people see it |
| 🔴 | **Worked example**: real records |
| ⚪ | **Idea**: why it is built this way |

The graph view (Cmd+G) uses the same colours. It draws this guide, not all {len(N):,} nodes.

## 🟢 Node types

{listing('type', [TYPES[t][0] for t, _ in tcount.most_common()])}

## 🟣 Relation families

{listing('family', [f for f, _ in fcount.most_common()])}

## 🟠 Sources

{listing('source', SOURCES)}

## 🔵 Files

{listing('file', FILES)}

## 🟡 Site pages

{listing('page', PAGES)}

## 🔴 Worked example

{listing('example', [INV, 'Microsoft 2026 proposal', 'Microsoft', 'Its coalitions', 'Its stewardship team'])}

## ⚪ Ideas

{listing('idea', ['Why relationships help', 'How an agent reads it', 'Where facts come from'])}

Counts read from `data/graph.json` on {TODAY}. To refresh: `python3 scripts/make_data_vault.py .`
""")
(cfg / "app.json").write_text(json.dumps({"useMarkdownLinks": True, "newLinkFormat": "relative", "alwaysUpdateLinks": True, "defaultViewMode": "preview", "propertiesInDocument": "hidden", "showInlineTitle": False}, indent=2))
rgb = lambda h: int(h[1:], 16)
(cfg / "graph.json").write_text(json.dumps({"collapse-filter": True, "search": '-file:"Start here" -file:"Talk-through"', "showTags": False, "showAttachments": False, "hideUnresolved": True, "showOrphans": False,
    "collapse-color-groups": False, "colorGroups": [{"query": f'path:"{f}"', "color": {"a": 1, "rgb": rgb(c)}} for _, f, c in G.values()],
    "showArrow": False, "textFadeMultiplier": -3, "nodeSizeMultiplier": 2.2, "lineSizeMultiplier": 1.6, "centerStrength": 0.6, "repelStrength": 14, "linkStrength": 0.9, "linkDistance": 90, "scale": 0.8, "close": True}, indent=2))
print("notes", sum(1 for _ in OUT.rglob("*.md")), "| families", dict(fcount)); print("answer", answer); print("team", [l for _, l in team]); print("unsourced", Counter(e["type"] for e in E if not e.get("source_url")).most_common(4)); print("holds", holds.get("description"))
