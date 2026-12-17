"""Writes docs/data-graph/, an Obsidian vault that explains the site's data as a context graph.

Usage: python3 scripts/make_data_vault.py .                        the guide, committed in docs/data-graph/
       python3 scripts/make_data_vault.py . --records --out DIR    the guide plus one note per graph node (about 1,400 files),
                                                                    for presenting in Obsidian; DIR is deleted and rewritten
Every count, relation and example is read from data/graph.json and data/relations.json; only the prose is written here.
"""
import datetime, json, re, shutil, sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote

import argparse
ap = argparse.ArgumentParser(); ap.add_argument("repo", nargs="?", default="."); ap.add_argument("--records", action="store_true"); ap.add_argument("--out")
args = ap.parse_args(); REPO = Path(args.repo); OUT = Path(args.out) if args.out else REPO / "docs" / "data-graph"
assert args.out or not args.records, "--records needs --out: the record notes are not committed"
GUIDE_CFG = REPO / "docs" / "data-graph" / ".obsidian"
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
ORDER = ["investor", "coalition", "person", "proposal", "company", "lab", "organization", "regulator", "policy", "response", "public"]  # the order types are listed in, to match the files in step 2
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

cfg = OUT / ".obsidian"; keep = {f.name: f.read_text() for f in GUIDE_CFG.glob("*.json") if f.name != "workspace.json"} if GUIDE_CFG.exists() else {}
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

# One note per graph node, linked by the real edges (only with --records)
REC = "8 Every record"
REC_COLOR = {"company": "#ec4899", "lab": "#f87171", "investor": "#38bdf8", "coalition": "#4ade80", "person": "#d4d4d8", "proposal": "#ffff1a",  # as in make_data_explainer.py
             "policy": "#fb923c", "regulator": "#5eead4", "response": "#a8a29e", "organization": "#c084fc", "public": "#c8b89a"}
rec_path, taken = {}, set()
for i, n in N.items():
    base = re.sub(r"\s+", " ", re.sub(r'[/\\\\:#^\[\]|?*"<>]', "-", n["label"])).strip(" .-")[:90].strip() or i
    name = base if (n["type"], base.casefold()) not in taken else f"{base} ({i})"
    taken.add((n["type"], name.casefold())); rec_path[i] = f"{REC}/{TYPES[n['type']][0]}/{name}.md"
def rec(i, up="", text=None):
    t = (text or N[i]["label"]).replace("[", "(").replace("]", ")")
    return f"[{t}]({up}{quote(rec_path[i])})" if args.records else f"[{t}]({SITE}/data/entities/{N[i]['uuid']}.jsonld)"
def strings(x):
    if isinstance(x, dict):
        for k, v in x.items(): yield k; yield from strings(v)
    elif isinstance(x, list):
        for v in x: yield from strings(v)
    elif isinstance(x, str): yield x
# Fund family in fund_votes.json -> the investor it belongs to. Fidelity's US funds belong to FMR LLC, not Fidelity International.
VOTER = {"Vanguard": "vanguard", "BlackRock (iShares)": "blackrock", "State Street (SPDR)": "state-street", "Capital Group (American Funds)": "capital-group", "Fidelity": "fidelity", "Parnassus": "parnassus", "Calvert": "calvert-research-and-management",
         "Domini": "domini", "Green Century": "green-century", "Impax (Pax)": "impax", "TIAA-CREF": "nuveen-tiaa", "Praxis": "praxis-mutual-funds-everence-financial", "JPMorgan": None}  # JPMorgan has no investor record yet
drawn_votes = 0
if args.records:
    inputs = list(FILES) + ["companies.json"]
    held = {f: set(strings(json.load(open(REPO / "data" / f)))) for f in inputs}
    out_e, in_e = defaultdict(list), defaultdict(list)
    for e in E: out_e[e["source"]].append(e); in_e[e["target"]].append(e)
    def fact(e, other, arrow):
        s = f" · [source]({e['source_url']})" if e.get("source_url") else " · derived"
        return f"- {arrow} {rec(other, '../../')}{s} · [JSON]({SITE}/data/relationships/{e['rel_uuid']}.jsonld)"
    def facts(es, key, arrow):
        by = defaultdict(list)
        for e in es: by[e["_rel"]].append(e)
        return "\n\n".join(f"**{REL[r]['label']}** ({len(v)})\n\n" + "\n".join(fact(e, e[key], arrow) for e in sorted(v, key=lambda e: N[e[key]]["label"])) for r, v in sorted(by.items(), key=lambda kv: -len(kv[1])))
    # Fund votes live in their own file, not in graph.json. The record notes draw them too, so the picture shows all the facts held.
    votes_out, votes_in = defaultdict(list), defaultdict(list)
    for i, n in N.items():
        for v in n.get("fund_votes") or []:
            who = VOTER.get(v["family"], "?"); assert who is None or who in N, ("fund family with no match", v["family"])
            if who: votes_out[who].append((i, v)); votes_in[i].append((who, v)); drawn_votes += 1
    def ballots(vs): return "\n".join(f"- {rec(o, '../../')} · voted {v['vote'].lower()}" + (f" · [source]({v['sources'][0]})" if v.get("sources") else "") for o, v in sorted(vs, key=lambda ov: N[ov[0]]["label"]))
    for i, n in N.items():
        ids = {i, n["label"], n.get("ticker")} - {None, ""}; files = [f for f in inputs if ids & held[f]]
        o, b = out_e[i], in_e[i]; k = len(o) + len(b)
        body = f"> [!success] {TYPES[n['type']][0]} · {k} relationship{'' if k == 1 else 's'}\n> {re.sub(chr(10), ' ', n.get('description') or TYPES[n['type']][1])}\n\n"
        body += f"**Its own JSON file:** [open]({SITE}/data/entities/{n['uuid']}.jsonld)" + (f" · **Source:** [open]({n['source_url']})" if n.get("source_url") else "") + "\n\n"
        body += f"**Is a:** [{fname('type', TYPES[n['type']][0])}](../../{quote(G['type'][1] + '/' + fname('type', TYPES[n['type']][0]) + '.md')})\n\n"
        if files: body += "**Named in these data files:** " + ", ".join(f"[{f}]({SITE}/data/{f})" for f in files) + "\n\n"
        if o: body += "## Facts that start here\n\n" + facts(o, "target", "→") + "\n\n"
        if b: body += "## Facts that point here\n\n" + facts(b, "source", "←") + "\n\n"
        if votes_out[i]: body += f"## How its funds voted ({len(votes_out[i])})\n\nFrom fund_votes.json; not counted in the relationships above.\n\n{ballots(votes_out[i])}\n\n"
        if votes_in[i]: body += f"## How fund families voted ({len(votes_in[i])})\n\nFrom fund_votes.json; not counted in the relationships above.\n\n{ballots(votes_in[i])}\n\n"
        if not k: body += "No relationship is on file yet.\n\n"
        body += "## The record as JSON\n\n```json\n" + json.dumps({a: v for a, v in n.items() if a != "degree"}, indent=2, ensure_ascii=False) + "\n```\n"
        q = OUT / rec_path[i]; q.parent.mkdir(parents=True, exist_ok=True)
        q.write_text(f"---\ntitle: {json.dumps(n['label'], ensure_ascii=False)}\ntags: [record, {n['type']}]\n---\n\n# {n['label']}\n\n{body}")

def islands():
    up = {i: i for i in N}
    def top(x):
        while up[x] != x: up[x] = up[up[x]]; x = up[x]
        return x
    for e in E: up[top(e["source"])] = top(e["target"])
    return sorted(Counter(top(i) for i in N).values(), reverse=True)
ISLES = islands(); ALONE = ISLES.count(1)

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
canvas("🗺️ 2 Ontology map", nb, [arrow(a, s1, b, s2, f"{' / '.join(r)} ({cnt(a, r, b):,})", "#7c4dbd") for a, s1, r, b, s2 in L])
size = lambda f, *ks: sum(len(json.load(open(REPO / "data" / f))[k]) for k in ks)
held_rows = [("proposals.json", "proposals", size("proposals.json", "proposals")), ("network.json", "organizations", size("network.json", "organizations")), ("people.json", "people", size("people.json", "people")),
             ("holdings.json", "holdings", size("holdings.json", "holdings")), ("fund_votes.json", "fund votes", size("fund_votes.json", "summary")), ("pathways.json", "company-lab ties", size("pathways.json", "ties")),
             ("value_chain_ties.json", "supply ties", size("value_chain_ties.json", "ties")), ("causality.json", "events", size("causality.json", "events")), ("regulators.json", "agencies", size("regulators.json", "bodies")), ("stakeholders.json", "groups", size("stakeholders.json", "organizations"))]
FILE_WHAT = {"proposals.json": "what was asked, where, and the vote", "network.json": "investors and coalitions, and who filed what", "people.json": "who leads engagement, and where they work", "holdings.json": "which investor holds which company",
             "fund_votes.json": "how fund families voted on each proposal", "pathways.json": "stakes and contracts between companies and AI labs", "value_chain_ties.json": "who supplies chips, compute and power", "causality.json": "laws, responses, and what led to what",
             "regulators.json": "government bodies", "stakeholders.json": "research and advocacy groups", "companies.json": "companies tracked, and investor routes"}
# Steps 2 and 3 list the same rows in the same order, so file and type can be matched one to one (owner, 2026-12-17).
PAIRS = [("network.json", ["investor", "coalition"], "those who file, and their groups"), ("people.json", ["person"], "someone who leads stewardship or engagement"), ("proposals.json", ["proposal"], "one AI ask at one company's annual meeting"),
         ("companies.json", ["company"], "a public company, such as Microsoft"), ("pathways.json", ["lab"], "a developer of AI models, such as OpenAI"), ("stakeholders.json", ["organization"], "a research, advocacy or standards body"),
         ("regulators.json", ["regulator"], "a government body"), ("causality.json", ["policy", "response", "public"], "")]
assert [t for _, ts, _ in PAIRS for t in ts] == ORDER and set(ORDER) == set(TYPES)
held = {f: c for f, _, c in held_rows} | {"companies.json": len(json.load(open(REPO / "data" / "companies.json")))}
assert {f for f, _, _ in PAIRS} <= set(held)
upper = lambda f: f.replace(".json", "").replace("_", " ").upper()
fact_web = f"[that fact's JSON file]({SITE}/data/relationships/{rname})"
short = ptitle.split(": ")[0] + " proposal"
steps = [  # (id, group, what happens, the same step for one real fact)
    ("a", "source", f"""# 🟠 1. COLLECT
**Find the fact in an original document, and keep the link to it.** {sourced:,} of {len(E):,} relationships link to their source. The other {len(E) - sourced:,} are worked out from them: investors who filed the same proposal are joined.

### Collected by script
- **SEC 8-K:** how the vote came out
- **SEC 13F:** which large managers hold which stocks
- **SEC PX14A6G:** letters investors send other shareholders
- **SEC N-PX:** how each fund voted, published every August

### Read by a researcher, then entered
- **SEC proxy statements:** what is on the ballot and who filed it
- **Company reports:** stakes, contracts, suppliers
- **Organizations' own pages:** staff and member lists
- **Laws and agency pages:** the rules themselves""", f"### One real fact\n{src(filed).replace('source', 'This document')} names **{INV}** as a lead filer of a proposal at Microsoft."),
    ("b", "file", "# 🔵 2. SORT\n**Put each fact in the file for its subject.** A file is plain text in a format called JSON, so a person can open it and a computer can read it.\n\n" + "\n".join(f"{i}. **{upper(f)}** ({held[f]:,}): {FILE_WHAT[f]}" for i, (f, _, _) in enumerate(PAIRS, 1))
        + "\n\n**Links only, so they become lines (step 4):** " + ", ".join(f"{upper(f)} ({held[f]:,})" for f in held if f not in {x[0] for x in PAIRS}) + ".",
        "### One real fact\nIt goes in **network.json**, which holds who filed what."),
    ("c", "type", "# 🟢 3. NAME\n**Decide what each thing is, and give it an ID that never changes.** Each thing is a *node* with exactly one type, so facts from different files meet.\n\n" + "\n".join(f"{i}. " + ", ".join(f"**{TYPES[t][0].upper()}** ({tcount[t]:,})" for t in ts) + (f": {what}" if what else "") for i, (_, ts, what) in enumerate(PAIRS, 1))
        + "\n\n**Same number, same things:** the file is in step 2, and the types it mainly supplies are here.",
        f"### One real fact\n**{INV}** is an *Investor*, ID {N[inv]['uuid'][:8]}…\n**{short}** is a *Proposal*, ID {N[PROP]['uuid'][:8]}…"),
    ("d", "family", f"# 🟣 4. CONNECT\n**Join two things with a defined relation.** The {len([r for r in REL.values() if isinstance(r, dict) and 'label' in r])} relations each have a written meaning, so *lead filer* always means the same thing. They fall into {len(FAMILIES)} families, each answering one question.\n\n" + "\n".join(f"- **{f.upper()}** ({c:,}): {FAMILIES[f][0][0].lower() + FAMILIES[f][0][1:]}" for f, c in fcount.most_common()),
        f"### One real fact\n**{INV}** → *lead filer* → **{short}**"),
    ("e", "idea", f"""# ⚪ 5. GRAPH
**All the connected facts together are the context graph:** {len(N):,} things and {len(E):,} relationships.

- **ONE FILE PER THING:** its type, ID, source and links
- **ONE FILE PER RELATIONSHIP:** who, what relation, to whom, and the source

### How connected is it?
- **{ISLES[0]:,}** things form one connected network
- **{len(N) - ISLES[0] - ALONE:,}** sit in {len(ISLES) - 1 - ALONE:,} small groups, such as an investor and its staff
- **{ALONE:,}** have no relationship recorded yet

A gap means no link has been found and sourced. It does not mean there is none.""", f"### One real fact\nIt now has its own address: {fact_web}."),
    ("f", "page", f"""# 🟡 6. USE
**The same facts serve two readers.**

### People
The site draws them as maps and tables, with a source on every row.

### AI agents
They skip the pictures. They open the files, look up what each relation means, follow the links and cite the source.

### A question it can answer
*Who filed at Microsoft, holds its shares and belongs to ICCR?* That takes three kinds of document and one graph.""", f"### One real fact\nOn the site it is a line in the Stakeholder graph. To an agent it is four fields: **subject, relation, object, evidence**.")]
# Two rows of three, so the cards stay readable when the whole map is on screen. Under each card, one real fact at that step.
CW, CH, FH, GAP, ROW = 800, 620, 140, 80, 870
at = [(n % 3 * (CW + GAP), n // 3 * ROW) for n in range(6)]
canvas("🗺️ 1 From source to graph", [box(i, t, x, y, G[k][2], CW, CH) for (x, y), (i, k, t, _) in zip(at, steps)] + [box(i + "x", f, x, y + CH + 24, G["example"][2], CW, FH) for (x, y), (i, _, _, f) in zip(at, steps)],
    [arrow(steps[n][0], "right", steps[n + 1][0], "left", "", "#868e96") for n in (0, 1, 3, 4)] + [arrow("cx", "bottom", "d", "top", "then", "#868e96")])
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

Five steps, about five minutes. Each step names what to show and what to say.

**Easiest way to present:** [How the data works]({SITE}/how-the-data-works.html), one page that tells this same story step by step with the real data. Press Next, or the right arrow key.

## 1. Where the data comes from · open [🗺️ 1 From source to graph]({quote('🗺️ 1 From source to graph.canvas')})

> "Read it left to right. I start from original documents: scripts check SEC filings every week, and people, laws and company ties are read by hand. Facts are sorted into files by subject. Each thing gets one type and one permanent ID. Then the facts connect those things, and that makes the graph."

## 2. The ontology · open [🗺️ 2 Ontology map]({quote('🗺️ 2 Ontology map.canvas')})

> "An ontology is the agreed list of what things exist and how they can relate. Here that is {len(TYPES)} kinds of thing and {sum(1 for r in REL.values() if isinstance(r, dict) and 'label' in r)} defined relations. Read any arrow as a sentence: *investor, holds shares in, company*."

## 3. All the data · press Cmd+G
{'' if args.records else chr(10) + '*Needs the vault built with `--records`; the copy in the repository draws only this guide.*' + chr(10)}
> "This is the actual data. Each small dot is one record: a company, an investor, a person, a proposal, a law. Colour is the kind of thing. The large named dots are the ontology: the kinds of thing, and the families of relation that join them. The picture is drawn from text files, which is what an AI agent reads."

The [🔑 Key]({quote('🔑 Key.md')}) explains every dot and line.

Hover over a dot to light up what it touches. Click it to open its record. {ALONE} of {len(N):,} records have no relationship on file yet, so they are tied only to their type.

## 4. One record · open {rec(inv)}

> "Here is Trillium. Each line is a fact: the relation, what it points to, the source document, and the JSON file for that one fact. The record itself is at the bottom, the way a computer reads it."

Simpler picture of the same record: [🗺️ 3 Trillium example]({quote('🗺️ 3 Trillium example.canvas')}).

## 5. Why build it this way · open {link('idea', 'Why relationships help', root=True)}

> "I can ask who filed at Microsoft, holds the stock and belongs to ICCR. No single filing answers that. The graph does, because it follows the relationships. And an AI agent can follow the same links and cite the source of each fact."

More on agents: {link('idea', 'How an agent reads it', root=True)}.

## If they ask

- **Is it scraped?** Partly. Scripts check SEC filings weekly. Most other facts were read and entered by hand, with their source.
- **Is there a database?** No. The data is files under version control, so every change is dated and can be traced.
- **How current is it?** SEC vote results and new filings are checked weekly. Holdings, people and lab ties are reviewed on slower cycles.
- **What is missing?** Direct dialogue is only here when an investor publishes it, and fund votes cover 13 fund families.
- **Does it recommend votes?** No. It records what happened.

Back to [Start here]({quote('Start here.md')}).
""")
# The key: what dots and lines mean, and how the ontology is built. Opens beside the graph when built with --records.
DEF = lambda k: REL[k].get("definition", "")
spot = lambda t: f'<span style="color:{REC_COLOR[t]}">●</span>'
fam_keys = {f: sorted(dict.fromkeys(LABEL[l] for l in ls), key=lambda k: -rcount[k]) for f, (_, ls) in FAMILIES.items()}
(OUT / "🔑 Key.md").write_text(f"""---
title: "Key"
date: {TODAY}
tags: [start]
---

# 🔑 Key

> [!info] The picture is not how the data is stored
> It is stored as text files that a computer reads. The graph is a drawing of them.

## Dots: what each thing is

Colour shows the type. Bigger dots have more links on record, which is not the same as more influence.

""" + "\n".join(f"- {spot(t)} **{TYPES[t][0]}** ({c:,}): {TYPES[t][1]}" for t, c in ((t, tcount[t]) for t in ORDER)) + (f"""

The {len(TYPES)} large dots named 🟢 are the **types** themselves. Each record is tied to its type.

The {len(FAMILIES)} white dots named 🟣 are the **families of relation**. Each is tied to the types it mostly joins.""" if args.records else "") + f"""

## Lines: how things relate

Read a line as a sentence: *Trillium, lead filer, this proposal*. Open a family to see what each relation means.

""" + "\n\n".join(f"> [!question]- {f} ({fcount[f]:,}): {FAMILIES[f][0]}\n" + "\n".join(f"> - **{REL[k]['label']}** ({'groups narrower ones' if REL[k].get('abstract') else format(rcount[k], ',')}): {DEF(k)}" for k in fam_keys[f]) for f, _ in fcount.most_common()) + (f"""

Two kinds of line are extra, and not counted in the {len(E):,} relationships:

- **Is a:** joins a record to its type. The type is stored in the record.
- **Fund votes** ({drawn_votes:,}): joins a fund family to a proposal it voted on. Stored in fund_votes.json.""" if args.records else "") + f"""

## How the ontology is built

An **ontology** is the agreed list of what can exist and how things can relate. It has four layers:

1. **Types:** the {len(TYPES)} kinds of thing above.
2. **Relations:** {len([r for r in REL.values() if isinstance(r, dict) and 'label' in r])} verbs, each with a written meaning.
3. **Rules:** which types a relation may join. *Member of* can point to a coalition or an organization, never to a proposal. {sum(1 for r in REL.values() if isinstance(r, dict) and r.get('domain') and r.get('range'))} relations have such a rule.
4. **Shared standards:** types and relations are matched to public vocabularies such as schema.org, so other systems understand them.

The records are then the real cases that fill it in. See [🗺️ 2 Ontology map]({quote('🗺️ 2 Ontology map.canvas')}).

## What is really stored

The line "Trillium, lead filer, this proposal" is this text:

```json
{json.dumps({k: rdoc[k] for k in ('relation', 'subject', 'object', 'evidence')}, indent=1, ensure_ascii=False)}
```

The long addresses are the permanent IDs. Open either one to get that record.

## Why some dots sit apart

{ISLES[0]:,} of {len(N):,} records form one connected network. {len(N) - ISLES[0] - ALONE:,} sit in {len(ISLES) - 1 - ALONE:,} small groups, and {ALONE:,} have no relationship yet. Many are investors whose staff were researched but who have no AI filing, holding or membership on record. A gap means no link has been found and sourced, not that none exists.
""")
def listing(group_key, titles): return "\n".join(f"- {link(group_key, t, root=True)}" for t in titles)
DOT = {"company": "pink", "lab": "coral", "investor": "blue", "coalition": "green", "person": "light grey", "proposal": "yellow", "policy": "orange", "regulator": "aqua", "response": "grey-brown", "organization": "purple", "public": "tan"}
GRAPH_NOTE = (f"## All the data: press Cmd+G\n\nThe graph view draws all {len(N):,} records, their relationships and fund votes, each tied to its type. The [🔑 Key]({quote('🔑 Key.md')}) explains every dot and line.\n\n| Dot | Kind of thing | Records | Start with |\n|---|---|---|---|\n" + "\n".join(
    f"| {DOT[t]} | {TYPES[t][0]} | {c:,} | {rec(max((i for i in N if N[i]['type'] == t), key=lambda i: N[i].get('degree', 0)))} |" for t, c in tcount.most_common())
    + "\n\nThe graph of this guide itself is saved under Bookmarks in the left sidebar.") if args.records else f"The graph view (Cmd+G) uses the same colours. It draws this guide, not all {len(N):,} nodes."
(OUT / "Start here.md").write_text(f"""---
title: "Start here"
date: {TODAY}
tags: [start]
---

# Start here

The tracker's data is a **context graph**: {len(N):,} nodes joined by {len(E):,} edges, each edge a defined relation.

**Presenting?** Open the [Talk-through]({quote('Talk-through.md')}).

| Open | Shows |
|---|---|
| [🔑 Key]({quote('🔑 Key.md')}) | What the dots and lines mean, and how the ontology is built |
| [🗺️ 1 From source to graph]({quote('🗺️ 1 From source to graph.canvas')}) | How documents become a graph, in six steps |
| [🗺️ 2 Ontology map]({quote('🗺️ 2 Ontology map.canvas')}) | The kinds of thing and how they relate |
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

{GRAPH_NOTE}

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
def graph_cfg(search, groups, **kw):
    return {"collapse-filter": True, "search": search, "showTags": False, "showAttachments": False, "hideUnresolved": True, "showOrphans": False, "collapse-color-groups": False,
            "colorGroups": [{"query": f'path:"{f}"', "color": {"a": 1, "rgb": rgb(c)}} for f, c in groups], "collapse-display": True, "showArrow": False, "textFadeMultiplier": -3, "nodeSizeMultiplier": 2.2, "lineSizeMultiplier": 1.6,
            "collapse-forces": True, "centerStrength": 0.6, "repelStrength": 14, "linkStrength": 0.9, "linkDistance": 90, "scale": 0.8, "close": True, **kw}
guide = graph_cfg(f'-file:"Start here" -file:"Talk-through" -file:"Key" -path:"{REC}"', [(f, c) for _, f, c in G.values()])
HUB = [(f"{G['type'][1]}/{fname('type', TYPES[t][0])}", c) for t, c in REC_COLOR.items()] + [(G["family"][1], "#ffffff")]
look = dict(showOrphans=True, textFadeMultiplier=-0.5, nodeSizeMultiplier=1.1, lineSizeMultiplier=2, centerStrength=0.65, repelStrength=12, linkStrength=1, linkDistance=250, scale=0.19)
onto_look = {**look, "nodeSizeMultiplier": 1.5, "lineSizeMultiplier": 0.6, "centerStrength": 0.45, "repelStrength": 14, "scale": 0.11}
dots = [(f"{REC}/{TYPES[t][0]}", c) for t, c in REC_COLOR.items()]
real = graph_cfg(f'path:"{REC}" OR path:"{G["type"][1]}" OR path:"{G["family"][1]}"', HUB + dots, **onto_look)
plain = graph_cfg(f'path:"{REC}"', dots, **look)
(cfg / "graph.json").write_text(json.dumps(real if args.records else guide, indent=2))
if args.records:
    # The Stakeholder graph's look: its black canvas and thin grey-blue lines.
    (cfg / "snippets").mkdir(exist_ok=True)
    (cfg / "snippets" / "tracker.css").write_text(".theme-dark { --background-primary: #1e1e1e; --background-secondary: #262626; --graph-line: #4d5263; --graph-text: #dcddde; --graph-node-focused: #ffffff; }\n"
        # Text in the collection chain's cards, sized to fill each card; measured in Obsidian, so measure again if the words change.
        + "".join(f'.canvas-node-content:has(h1[data-heading*=". {w}"]) .markdown-preview-view {{ font-size: {px}px; }}\n' for w, px in {"COLLECT": 19, "SORT": 23, "NAME": 23, "CONNECT": 24, "GRAPH": 24, "USE": 25}.items())
        + f'.canvas-node-content:has([data-heading="One real fact"]) .markdown-preview-view {{ font-size: 19px; }}\n')
    (cfg / "appearance.json").write_text(json.dumps({"theme": "obsidian", "enabledCssSnippets": ["tracker"]}, indent=2))
    (cfg / "bookmarks.json").write_text(json.dumps({"items": [{"type": "graph", "ctime": 1, "title": "All the data", "options": real}, {"type": "graph", "ctime": 7, "title": "Records only, without the ontology", "options": plain}, {"type": "graph", "ctime": 2, "title": "How the guide fits together", "options": guide},
        {"type": "file", "ctime": 8, "path": "🔑 Key.md"}, {"type": "file", "ctime": 3, "path": "Talk-through.md"}, {"type": "file", "ctime": 4, "path": "🗺️ 1 From source to graph.canvas"}, {"type": "file", "ctime": 5, "path": "🗺️ 2 Ontology map.canvas"}, {"type": "file", "ctime": 6, "path": "🗺️ 3 Trillium example.canvas"}]}, ensure_ascii=False, indent=2))
print("notes", sum(1 for _ in OUT.rglob("*.md")), "| families", dict(fcount)); print("answer", answer); print("team", [l for _, l in team]); print("unsourced", Counter(e["type"] for e in E if not e.get("source_url")).most_common(4)); print("holds", holds.get("description"))
if args.records:
    # Opens on the graph, with the key beside it.
    leaf = lambda i, kind, state, title: {"id": i, "type": "leaf", "state": {"type": kind, "state": state, "title": title}}
    tabs = lambda i, kids: {"id": i, "type": "tabs", "children": kids}
    (cfg / "workspace.json").write_text(json.dumps({"main": {"id": "m", "type": "split", "direction": "vertical", "children": [tabs("m1", [leaf("graph", "graph", {}, "Graph view"), leaf("c1", "canvas", {"file": "🗺️ 1 From source to graph.canvas"}, "🗺️ 1 From source to graph"), leaf("c2", "canvas", {"file": "🗺️ 2 Ontology map.canvas"}, "🗺️ 2 Ontology map")])]},
        "left": {"id": "l", "type": "split", "direction": "horizontal", "width": 260, "collapsed": True, "children": [tabs("l1", [leaf("l2", "file-explorer", {"sortOrder": "alphabetical"}, "Files"), leaf("l3", "bookmarks", {}, "Bookmarks")])]},
        "right": {"id": "r", "type": "split", "direction": "horizontal", "width": 400, "children": [tabs("r1", [leaf("key", "markdown", {"file": "🔑 Key.md", "mode": "preview", "source": False}, "🔑 Key")])]}, "active": "graph"}, ensure_ascii=False, indent=2))
    print("fund votes drawn", drawn_votes)
