"""Builds data/graph.json, the single relationship store every tab reads from.

Think of it like an Obsidian vault: every company, lab, fund, advocacy group, person,
proposal, policy and company response is a "node", and every relationship between them
is an "edge" with a type and a source link. Add a fact to any input file, run this
script, and it appears everywhere on the site it is relevant.

Inputs (all in data/):
  network.json    organizations, proposals, filer and coalition edges
  people.json     engagement leads and their professional ties
  pathways.json   public companies, frontier labs, and the ties between them
  holdings.json   which investors hold which companies (SEC Form 13F)
  causality.json  policies, company responses, public engagement, and what led to what
  proposals.json  proposal details and vote results (merged onto proposal nodes)

Derived automatically (no extra research needed):
  "co-filed with"  between two organizations that filed or co-filed the same proposal
  "proposal at"    from each proposal to its company
"""

import json
import re
from collections import defaultdict
from itertools import combinations
from pathlib import Path

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_jsonld  # noqa: E402
import relations  # noqa: E402
import relationship_ids  # noqa: E402
import entity_ids  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "data"

TICKER_NAME = {"MSFT": "Microsoft", "GOOGL": "Alphabet", "META": "Meta", "AMZN": "Amazon",
               "NVDA": "Nvidia", "AAPL": "Apple", "TSLA": "Tesla"}


def load(name):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else {}



STOP = {"the", "of", "on", "and", "for", "a", "an", "to", "in", "report", "ai", "inc", "llc", "lp", "asset", "management",
        "investments", "investment", "capital", "fund", "funds", "group", "office"}


def words(text):
    return {w for w in re.findall(r"[a-z0-9]+", (text or "").lower()) if w not in STOP and len(w) > 2}


def similar(a, b, cutoff=0.5):
    A, B = words(a), words(b)
    return bool(A and B) and len(A & B) / min(len(A), len(B)) >= cutoff


def main():
    global REL, REL_ALIAS
    REL, REL_ALIAS = relations.load()
    nodes, edges = {}, []

    def node(id_, **kw):
        if id_ not in nodes:
            nodes[id_] = {"id": id_, **kw}
        else:
            for k, v in kw.items():
                if v not in (None, "", []) and not nodes[id_].get(k):
                    nodes[id_][k] = v
        return nodes[id_]

    def edge(a, b, type_, layer, source_url=None, **kw):
        edges.append({"source": a, "target": b, "type": type_, "layer": layer, "source_url": source_url, **kw})

    # Companies first, so every layer below can point at the same company node.
    # data/companies.json is the list of companies in scope, with sectors and shareholder route.
    # Listed companies are keyed by ticker (so filings and pathways join up); private or unverified
    # ones by their id, so none is silently left out.
    for c in load("companies.json") or []:
        listed = c.get("ticker") and c.get("ticker") not in ("private", "UNVERIFIED")
        if c.get("id") or listed:
            node("co-" + (c["ticker"].upper() if listed else c["id"]), type="company", layer="companies", label=c["name"],
                 ticker=c["ticker"] if listed else None,
                 sectors=c.get("sectors"), shareholder_route=c.get("shareholder_route"),
                 tier=c.get("tier"), tiers=c.get("tiers"),
                 basis_type=c.get("basis_type"), description=(c.get("engagement_basis") or {}).get("text"),
                 source_url=(c.get("engagement_basis") or {}).get("url"))
    pw = load("pathways.json")
    # Pathway-only companies (not in companies.json) still get a tier, so every company node has one.
    PATHWAY_TIERS = {"MU": "chips", "ASML": "chips", "INTC": "chips", "DELL": "chips", "SNOW": "deployers"}
    for c in pw.get("public_companies", []):
        c["ticker"] = c.get("ticker", c["id"]).split("/")[-1].strip()
        node("co-" + c["ticker"].upper(), tier=PATHWAY_TIERS.get(c["ticker"].upper()), type="company", layer="companies", label=c["name"],
             ticker=c.get("ticker"), exchange=c.get("exchange"), country=c.get("country"))
    for t, name in TICKER_NAME.items():
        node("co-" + t, type="company", layer="companies", label=name, ticker=t)
    company_id = {c["id"]: "co-" + c.get("ticker", c["id"]).upper() for c in pw.get("public_companies", [])}

    for lab in pw.get("labs", []):
        node("lab-" + lab["id"], type="lab", layer="companies", label=lab["name"], status=lab.get("status"), tier="labs",
             description=lab.get("description"), source_url=lab.get("source_url"))
    for t in pw.get("ties", []):
        a = company_id.get(t["from"], "co-" + t["from"].upper())
        if a in nodes and "lab-" + t["to"] in nodes:
            edge(a, "lab-" + t["to"], t["type"], "companies", t.get("source_url"),
                 description=t.get("description"), strength=t.get("strength"), as_of=t.get("as_of"))

    # Investors, advocacy groups and coalitions.
    net = load("network.json")
    for o in net.get("organizations", []):
        node(o["id"], type="coalition" if o.get("type") == "coalition" else "investor", layer="investors",
             label=o["name"], org_type=o.get("type"), description=o.get("description"),
             website=o.get("website"), source_url=o.get("source_url"))

    # Proposals, with vote details merged in from proposals.json where the ids match.
    details = {p.get("id"): p for p in load("proposals.json").get("proposals", []) if p.get("id")}
    for p in net.get("proposals", []):
        d = {**p, **{k: v for k, v in details.get(p["id"], {}).items() if v not in (None, "")}}
        co = "co-" + p["company"].upper()
        node(co, type="company", layer="companies", label=TICKER_NAME.get(p["company"], p["company"]), ticker=p["company"])
        node(p["id"], type="proposal", layer="proposals", label=f'{TICKER_NAME.get(p["company"], p["company"])} {p.get("year")}: {p.get("title")}',
             company=p["company"], year=p.get("year"), topic=d.get("topic"), subtopic=d.get("subtopic"),
             status=d.get("status"), support_pct=d.get("support_pct"), source_url=d.get("source_url"))
        edge(p["id"], co, "proposal at", "proposals", d.get("source_url"))

    filers = defaultdict(set)
    for e in net.get("edges", []):
        if e["from"] in nodes and e["to"] in nodes:
            layer = "investors" if e["relation"] in ("member of", "engaged directly", "sought engagement", "joined an investor letter to", "wrote to") else "proposals"
            edge(e["from"], e["to"], e["relation"], layer, e.get("source_url"), **{k: e[k] for k in ("note", "as_of", "reported_by", "steps") if e.get(k)})
            if e["relation"] in ("lead filer", "co-filer", "exempt solicitation"):
                filers[e["to"]].add(e["from"])

    # Coalition records at companies (docs/plans/2026-11-27-coalition-paths.md §3). The edge type says only what the
    # source shows: a focus list, a member filing the coalition lists, or support while shareholders vote.
    # members_named holds only organizations the source itself names.
    ENG_TYPE = {"filing": "lists a member filing at", "making the case": "made the case at", "announced filings": "announced member filings at"}
    for g in net.get("engagements", []):
        co = "co-" + g["company"].upper()
        co = co if co in nodes else "co-" + g["company"]  # companies without a ticker keep their id
        if g["coalition"] in nodes and co in nodes:
            extra = {k: g[k] for k in ("activity", "topic", "year", "members_named", "proposal_ids") if g.get(k) not in (None, [])}
            if g.get("activity") in ENG_TYPE:
                edge(g["coalition"], co, ENG_TYPE[g["activity"]], "investors", g.get("source_url"), context=g.get("what"), as_of=g.get("as_of"), **extra)
            else:
                edge(co, g["coalition"], "focus company of", "investors", g.get("source_url"), context=g.get("what"), as_of=g.get("as_of"), **extra)

    # Derived: organizations that worked on the same proposal are connected.
    pairs = defaultdict(list)
    for prop, orgs in filers.items():
        for a, b in combinations(sorted(orgs), 2):
            pairs[(a, b)].append(prop)
    for (a, b), props in pairs.items():
        edge(a, b, "co-filed with", "investors", None, derived=True, weight=len(props), proposals=props)

    # People and their professional ties.
    ppl = load("people.json")
    for pp in ppl.get("people", []):
        pid = "person-" + pp["id"]
        node(pid, type="person", layer="people", label=pp["name"], title=pp.get("title"), org_name=pp.get("org_name"),
             ai_focus=pp.get("ai_focus"), source_url=pp.get("profile_url"), verified=pp.get("verified_date"))
        if pp.get("org_id"):
            org = pp["org_id"] if pp["org_id"] in nodes else next(
                (n["id"] for n in nodes.values() if n["type"] in ("investor", "coalition")
                 and similar(n["label"], pp.get("org_name") or "", 0.9)), pp["org_id"])
            node(org, type="investor", layer="investors", label=pp.get("org_name") or org)
            edge(pid, org, "works at", "people", pp.get("profile_url"))
    for r in ppl.get("relations", []):
        a = "person-" + r["from"]
        b = r["to"] if r["to"] in nodes else "person-" + r["to"]
        if a in nodes and b in nodes:
            edge(a, b, r["type"], "people", r.get("source_url"), context=r.get("context"))

    # Holdings: which investors own which companies (portfolio layer).
    h = load("holdings.json")
    # A 13F filer that is already in the network (same name, or a listed alias) is the same organization, so its
    # holdings attach to that node instead of creating a second one.
    def hnorm(s):
        s = re.sub(r"\(.*?\)", "", (s or "").lower())
        s = re.sub(r"\b(the|inc|llc|lp|corp|co|group|plc)\b", "", s)
        return re.sub(r"[^a-z0-9]", "", s)
    HOLDER_ALIAS = {"nbim": "nbim", "federated-hermes": "federated-hermes-eos", "legal-general": "lgim",
                    "nys-common-retirement-fund": "new-york-state-common-retirement-fund", "calpers": "calpers", "calstrs": "calstrs"}
    by_norm = {hnorm(n["label"]): n["id"] for n in nodes.values() if n["type"] in ("investor", "coalition")}
    holder_node = {}
    for i in h.get("investors", []):
        hid = HOLDER_ALIAS.get(i["id"]) if HOLDER_ALIAS.get(i["id"]) in nodes else by_norm.get(hnorm(i["name"]))
        if not hid:
            hid = i["id"]
            node(hid, type="investor", layer="investors", label=i["name"], source_url=i.get("filing_url"))
        holder_node[i["id"]] = hid
    for x in h.get("holdings", []):
        co = "co-" + x["company"].upper()
        if x["investor"] in holder_node and co in nodes:
            edge(holder_node[x["investor"]], co, "holds shares in", "companies", x.get("source_url"),
                 value_usd=x.get("value_usd"), pct_of_portfolio=x.get("pct_of_portfolio"))

    # Policy, responses and the public: events, and what led to what.
    cz = load("causality.json")
    for ev in cz.get("events", []):
        t = {"government": "policy", "public": "public"}.get(ev.get("lane"), "response")
        node("ev-" + ev["id"], type=t, layer="policy" if t != "public" else "public", label=ev["title"],
             date=ev.get("date"), lane=ev.get("lane"), kind=ev.get("kind"), actor=ev.get("actor"),
             jurisdiction=ev.get("jurisdiction"), description=ev.get("summary"), source_url=ev.get("source_url"))
    actors = [n for n in nodes.values() if n["type"] in ("company", "lab", "investor", "coalition")]
    for ev in cz.get("events", []):
        who = next((n for n in actors if similar(n["label"], ev.get("actor") or "", 0.6)), None)
        if who:
            edge(who["id"], "ev-" + ev["id"], "acted in", "policy", ev.get("source_url"))
    # Government bodies (data/regulators.json): nodes in the Connections view, each tied to the body it sits under,
    # and to the events it issued, which show in the Proposals view (owner, 2026-11-30).
    import re as _re
    regs = load("regulators.json").get("bodies", [])
    def alias_re(m):
        # Acronyms match as whole words and in capitals (so "SEC" is not "cybersecurity"); names match anywhere.
        return _re.compile(r"\b" + _re.escape(m) + r"\b") if m.isupper() or len(m) <= 5 else _re.compile(_re.escape(m), _re.I)
    reg_res = [(b, [alias_re(m) for m in b.get("matches", [])]) for b in regs]
    parent = {b["id"]: b.get("part_of") for b in regs}
    for b in regs:
        node("gov-" + b["id"], type="regulator", layer="government", label=b["name"], jurisdiction=b.get("jurisdiction"),
             jurisdiction_detail=b.get("detail"), website=b.get("url"), source_url=b.get("url"))
    for b in regs:
        if b.get("part_of"):
            edge("gov-" + b["id"], "gov-" + b["part_of"], "part of", "government", b.get("url"))
    for ev in cz.get("events", []):
        if ev.get("lane") != "government":
            continue
        hits = {b["id"] for b, res in reg_res if any(r.search(ev.get("actor") or "") for r in res)}
        # The most specific body wins: a match on a department drops its parent (DSIT, not also the UK Government).
        hits = {h for h in hits if not any(parent.get(o) == h for o in hits)}
        for h in sorted(hits):
            edge("gov-" + h, "ev-" + ev["id"], "issued", "proposals", ev.get("source_url"))
    for l in cz.get("links", []):
        a, b = "ev-" + l["from"], "ev-" + l["to"]
        if a in nodes and b in nodes:
            edge(a, b, l["type"], "policy", l.get("source_url"), explanation=l.get("explanation"))

    # Proposals from the SEC research that the network file does not have yet.
    org_names = {n["id"]: n["label"].lower() for n in nodes.values() if n["type"] in ("investor", "coalition")}
    net_props = [n for n in nodes.values() if n["type"] == "proposal"]
    covered = set()  # network proposals already paired with an SEC record
    twin_of = {}  # proposals.json id -> network proposal id it was merged into
    # Filers already linked by hand (network.json proposal_links) don't also get a "filed (named in proxy)" edge.
    filer_linked = {(e["from"], e["to"]) for e in net.get("proposal_links", []) if e["relation"] in ("lead filer", "co-filer")}
    for p in load("proposals.json").get("proposals", []):
        if p["id"] in nodes:
            continue
        cands = [n for n in net_props if n["id"] not in covered and n.get("company") == p["company"] and n.get("year") == p["year"]
                 and similar(n["label"].split(": ", 1)[-1], p["title"])]
        twin = max(cands, key=lambda n: len(words(n["label"]) & words(p["title"])), default=None)
        if twin:
            covered.add(twin["id"])
            twin_of[p["id"]] = twin["id"]
            # The SEC-based record is authoritative: support comes from the 8-K vote counts and the
            # topic tag must match the proposal feed, so both files always agree.
            for k in ("support_pct", "status", "subtopic", "topic"):
                if k in p:
                    twin[k] = p[k]
            twin["results_url"] = p.get("results_url")
            twin["sec_id"] = p["id"]  # its id in proposals.json, so pages can join the two
            continue
        co = "co-" + p["company"].upper()
        node(co, type="company", layer="companies", label=TICKER_NAME.get(p["company"], p["company"]), ticker=p["company"])
        node(p["id"], type="proposal", layer="proposals", label=f'{TICKER_NAME.get(p["company"], p["company"])} {p["year"]}: {p["title"]}',
             company=p["company"], year=p["year"], topic=p.get("topic"), subtopic=p.get("subtopic"), status=p.get("status"),
             support_pct=p.get("support_pct"), proponent=p.get("proponent"), source_url=(p.get("proxy_url") or p.get("source_url")))
        edge(p["id"], co, "proposal at", "proposals", (p.get("proxy_url") or p.get("source_url")))
        prop = (p.get("proponent") or "").lower()
        for oid, name in org_names.items():
            core = name.replace(" asset management", "").replace(" investments", "").replace(", inc.", "")
            if len(core) > 3 and core in prop and (oid, p["id"]) not in filer_linked:
                edge(oid, p["id"], "filed (named in proxy)", "proposals", (p.get("proxy_url") or p.get("source_url")))
    for x in load("proposals.json").get("exempt_solicitations", []):
        filer = (x.get("filer") or "").lower()
        for oid, name in org_names.items():
            core = name.replace(" asset management", "").replace(" investments", "")
            if len(core) > 3 and core in filer:
                edge(oid, "co-" + (x.get("ticker") or "").upper(), "exempt solicitation " + (x.get("position") or "").lower(), "proposals", x.get("url"))

    # One canonical proposal list, so the feed and the graph always agree.
    # SEC vote details stay on the SEC records; proposals only the filer network found are added.
    pj = load("proposals.json")
    known = {p["id"] for p in pj.get("proposals", [])}
    twins_of = {}
    for p in pj.get("proposals", []):
        twins_of[p["id"]] = p
    merged_ids = set()
    for n in nodes.values():
        if n["type"] != "proposal" or n["id"] in known or n["id"] in covered:
            continue
        pj.setdefault("proposals", []).append({
            "id": n["id"], "company": n.get("company"), "year": n.get("year"),
            "title": n["label"].split(": ", 1)[-1], "topic": n.get("topic"), "subtopic": n.get("subtopic"),
            "status": n.get("status"), "support_pct": n.get("support_pct"), "proxy_url": n.get("source_url"),
            "source": "filer network research"})
        merged_ids.add(n["id"])
    if merged_ids:
        (DATA / "proposals.json").write_text(json.dumps(pj, indent=1, ensure_ascii=False) + "\n")
        print(f"  added {len(merged_ids)} proposals to proposals.json from the filer network")

    # Filers, co-filers and backing coalitions found later (network.json "proposal_links"), resolved after
    # every proposal exists so links to SEC-only proposals and to merged twins both land.
    for e in net.get("proposal_links", []):
        target = e["to"] if e["to"] in nodes else twin_of.get(e["to"])
        if e["from"] in nodes and target in nodes:
            edge(e["from"], target, e["relation"], "proposals", e.get("source_url"), **({"note": e["note"]} if e.get("note") else {}))
        else:
            print(f"  warning: proposal link not resolved: {e['from']} -> {e['to']}")

    # Direct engagements an investor reports itself (data/scorecard.json "parnassus_timeline"): private
    # engagement, not a filing, so it gets its own edge type, one per company, with every dated step.
    sc = load("scorecard.json") if (DATA / "scorecard.json").exists() else {}
    co_by_name = {n["label"].lower(): n["id"] for n in nodes.values() if n["type"] == "company"}
    co_by_name.update({"nvidia": "co-NVDA", "verisk analytics": co_by_name.get("verisk") or co_by_name.get("verisk analytics")})
    steps = defaultdict(list)
    for e in sc.get("parnassus_timeline", []):
        cid = co_by_name.get((e.get("company") or "").lower())
        if cid and "parnassus" in nodes:
            steps[cid].append(e)
    for cid, es in steps.items():
        es = sorted(es, key=lambda e: str(e.get("date")))
        edge("parnassus", cid, "engaged directly", "investors", es[0].get("source_url"),
             reported_by="Parnassus", steps=[{"date": e.get("date"), "title": e.get("title"), "source_url": e.get("source_url"),
                                             "source_page": e.get("source_page")} for e in es])

    # Fields for the impact investor view, copied from proposals.json and companies.json
    # (vote history, filing deadlines, calls for co-filers) onto the matching graph nodes.
    PHASE2_FIELDS = ("vote_history", "filing_deadline", "filing_deadline_source", "seeking", "meeting_date",
                     "results_url", "support_note", "results_note", "status_reason", "status_source_url",
                     "plain_summary", "plain_summary_source", "plain_summary_note", "ask_id", "category")
    # The SEC-based record (proposals.json) is authoritative for these, whatever the node's id.
    AUTHORITATIVE = ("support_pct", "status", "topic", "subtopic")
    pj_by_id = {p["id"]: p for p in load("proposals.json").get("proposals", [])}
    for pid, p in pj_by_id.items():
        target = nodes.get(pid) or nodes.get(twin_of.get(pid, ""))
        if target:
            for k in PHASE2_FIELDS:
                if p.get(k) not in (None, [], ""):
                    target[k] = p[k]
            for k in AUTHORITATIVE:
                if k in p:
                    target[k] = p[k]
    for c in load("companies.json") or []:
        key = "co-" + (c["ticker"].upper() if c.get("ticker") and c["ticker"] not in ("private", "UNVERIFIED") else c.get("id", ""))
        if key in nodes:
            for k in ("next_proposal_deadline", "next_proposal_deadline_source", "next_proposal_deadline_status", "next_proposal_deadline_quote", "next_proposal_deadline_note"):
                if c.get(k):
                    nodes[key][k] = c[k]

    # Research and advocacy organizations, company and lab responses, and their sourced ties
    # (data/stakeholders.json; docs/plans/2026-11-28-stakeholder-map.md). A tie's relation must be one of the fixed
    # list, and both its ends must exist; anything else stops the build, so no unsourced kind of claim slips in.
    # The allowed relations are those marked "stakeholder" in the relation registry (data/relations.json).
    STAKE_RELATIONS = {a for r in REL.values() if r.get("stakeholder") for a in r.get("aliases", [])}
    sh = load("stakeholders.json") or {}
    for o in sh.get("organizations", []):
        node(o["id"], type="organization", layer="organizations", label=o["name"], org_type=o.get("org_type"),
             kind=o.get("kind"), focus=o.get("focus"), description=o.get("description"), website=o.get("website"),
             source_url=o.get("source_url"))
    for r in sh.get("responses", []):
        node(r["id"], type="response", layer="policy", label=r["title"], date=r.get("date"), kind=r.get("kind"),
             actors=r.get("actors"), description=r.get("summary"), source_url=r.get("source_url"),
             signatories_as_of=r.get("signatories_as_of"))
    bad, seen_ties = [], set()
    for t in sh.get("ties", []):
        key = (t["from"], t["relation"], t["to"], t.get("date"))
        key2 = (t["from"], t["relation"], t["to"], t.get("source_url"))
        if key in seen_ties or key2 in seen_ties:
            bad.append(f"duplicate: {t['from']} -[{t['relation']}]-> {t['to']} {t.get('date') or ''}")
            continue
        seen_ties.update((key, key2))
        if t["relation"] not in STAKE_RELATIONS or t["from"] not in nodes or t["to"] not in nodes:
            bad.append(f"{t['from']} -[{t['relation']}]-> {t['to']}")
            continue
        edge(t["from"], t["to"], t["relation"], "organizations", t.get("source_url"),
             **{k: t[k] for k in ("quote", "date", "note", "basis", "review_status") if t.get(k)})
    for r in sh.get("responses", []):
        bad += [f"{r['id']}: actor {a} is not a node id" for a in r.get("actors") or [] if a not in nodes]
    if bad:
        raise SystemExit("stakeholders.json ties with an unknown relation or a missing end:\n  " + "\n  ".join(bad))

    # Everything the folded sections show, carried in the graph so the Network and Proposals pages can draw it
    # (owner, 2026-11-28: all the data from the other sections "stored and able to be ... visually represented"
    # in both graphs). Each field keeps its source; nothing is computed here beyond joining records.
    def pnode(pid):
        return nodes.get(pid) or nodes.get(twin_of.get(pid, ""))

    # Fund-family votes (data/fund_votes.json, from N-PX filings): a list on each proposal node. Rows marked
    # NEEDS_CHECK are held back and counted; unreviewed rows say so (PRODUCT.md Never claim 4).
    fv = load("fund_votes.json") or {}
    reviewed = {(r["family"], pid) for r in fv.get("reviewed", []) if isinstance(r, dict) for pid in r.get("proposal_ids", [])}
    for r in fv.get("summary", []):
        t = pnode(r["proposal_id"])
        if not t:
            print(f"  warning: fund vote for unknown proposal {r['proposal_id']}")
            continue
        if r.get("vote") == "NEEDS_CHECK":
            t["fund_votes_held_back"] = t.get("fund_votes_held_back", 0) + 1
            continue
        t.setdefault("fund_votes", []).append({"family": r["family"], "vote": r["vote"], "counts": r.get("counts"),
                                              "sources": r.get("sources", []),
                                              "reviewed": bool(r.get("reviewed")) or (r["family"], r["proposal_id"]) in reviewed})

    # Campaign stage and commitments (data/campaigns.json): one summary per ask at each company, on the company node,
    # and the campaign id on each of its proposals.
    cp = load("campaigns.json") or {}
    for c in cp.get("campaigns", []):
        co = nodes.get("co-" + c["company"].upper()) or nodes.get("co-" + c["company"])
        if co:
            co.setdefault("campaigns", []).append({k: c.get(k) for k in ("id", "ask", "ask_label", "stage", "stage_label", "stage_basis",
                                                                       "filings", "votes", "best_support")})
        for p in c.get("proposals", []):
            t = pnode(p if isinstance(p, str) else p.get("id", ""))
            if t:
                t["campaign_id"] = c["id"]
    for m in cp.get("commitments", []):
        co = nodes.get("co-" + m["company"].upper()) or nodes.get("co-" + m["company"])
        if co:
            co.setdefault("commitments", []).append({k: m.get(k) for k in ("id", "engaged_by", "related_proposal_id", "promised", "status",
                                                                         "commitment_source_url", "commitment_source_kind")})

    # How far each ask is already required by a policy (data/coverage.json), on proposals with that ask.
    cov = defaultdict(list)
    for x in (load("coverage.json") or {}).get("entries", []):
        cov[x["ask_id"]].append({k: x.get(k) for k in ("policy_id", "graph_id", "coverage", "note", "source_url", "reviewed")})
    # Stored once per ask (top-level "coverage_by_ask"); a proposal finds its rows through its ask_id.

    # Company-to-company ties across the AI value chain (data/value_chain_ties.json; the company-to-lab ties come from
    # pathways.json above). Names are matched to company nodes by their label.
    labels = {n["label"].lower(): n["id"] for n in nodes.values() if n["type"] in ("company", "lab")}
    def by_name(s):
        s = s.lower()
        return labels.get(s) or next((i for lab, i in labels.items() if lab.startswith(s) or s.startswith(lab.split(" (")[0])), None)
    for t in (load("value_chain_ties.json") or {}).get("ties", []):
        a, b = by_name(t["from"]), by_name(t["to"])
        if a and b:
            if t.get("weight") and t["weight"].get("measure") != "share of supplier revenue":
                raise SystemExit(f"value_chain_ties.json: weight on {t['from']} -> {t['to']} must be share of supplier revenue")
            edge(a, b, t["type"], "companies", t.get("source_url"), description=t.get("description"), as_of=t.get("as_of"),
                 # "revenue_share", not "weight": co-filing edges already use "weight" for a count of proposals.
                 **({"revenue_share": t["weight"]} if t.get("weight") else {}), **({"deal": t["deal"]} if t.get("deal") else {}))
        else:
            print(f"  warning: value-chain tie not matched: {t['from']} -> {t['to']}")

    # Company size in its value-chain segment (data/companies.json "size"; plan 2026-11-28 value chain weights):
    # drawn only against peers with the same measure, segment, source and year.
    for c in load("companies.json") or []:
        s = c.get("size")
        if not s:
            continue
        if not s.get("segment"):
            raise SystemExit(f"companies.json: size for {c.get('ticker') or c.get('id')} has no segment")
        key = "co-" + (c["ticker"].upper() if c.get("ticker") and c["ticker"] not in ("private", "UNVERIFIED") else c.get("id", ""))
        if key in nodes:
            nodes[key]["size"] = s

    # Degree, for sizing dots.
    deg = defaultdict(int)
    for e in edges:
        deg[e["source"]] += 1
        deg[e["target"]] += 1
    for n in nodes.values():
        n["degree"] = deg[n["id"]]

    # Permanent UUIDs (data/entity_ids.json): fixed for good, whatever the entity is later renamed to.
    for note in entity_ids.assign(nodes):
        print("  " + note)

    # Every edge's wording maps to a permanent relation key (data/relations.json); unknown wording stops the build.
    # Each relationship then gets its permanent UUID (data/relationship_ids.json): identity = subject UUID | relation
    # | object UUID | date, so edges that are the same fact from several sources share one relationship.
    unknown = sorted({e["type"] for e in edges if e["type"] not in REL_ALIAS})
    if unknown:
        raise SystemExit("Relations not in data/relations.json (add them, or an alias): " + "; ".join(unknown))
    keys = []
    for e in edges:
        k = REL_ALIAS[e["type"]]
        e["relation"], e["relation_label"] = k, REL[k]["label"]
        a, b = nodes[e["source"]]["uuid"], nodes[e["target"]]["uuid"]
        if REL[k].get("symmetric"):  # the same symmetric fact recorded in either direction is one relationship
            a, b = sorted((a, b))
        e["_identity"] = relationship_ids.identity(a, k, b, relationship_ids.norm_date(e))
        keys.append(e["_identity"])
    rel_uuid, retired = relationship_ids.assign(keys)
    for e in edges:
        e["rel_uuid"] = rel_uuid[e.pop("_identity")]
    merged = len(edges) - len(set(rel_uuid.values()))
    print(f"  relationships: {len(set(rel_uuid.values()))} (from {len(edges)} edges; {merged} edges are the same fact "
          f"as another and share its relationship){f'; {retired} retired' if retired else ''}")

    out = {"nodes": list(nodes.values()), "edges": edges, "coverage_by_ask": dict(cov)}
    (DATA / "graph.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    # One JSON-LD file per entity, named by its UUID (data/entities/, data/context.jsonld).
    # Strip the internal identity field before saving; write the linked-data export.
    n_ent, n_rel = build_jsonld.write(out, REL)
    print(f"  linked data: {n_ent} entity files, {n_rel} relationship files, vocabulary in data/vocab/")
    by_type = defaultdict(int)
    for n in nodes.values():
        by_type[n["type"]] += 1
    print(f"graph.json: {len(nodes)} nodes, {len(edges)} edges")
    print("  " + ", ".join(f"{k}: {v}" for k, v in sorted(by_type.items())))


if __name__ == "__main__":
    main()
