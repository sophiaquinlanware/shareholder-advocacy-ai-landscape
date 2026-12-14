"""Visual lab, portfolio overlay -> data/lab_portfolio.json.

Lays each tracked holder's Form 13F positions over the AI value chain, the way an endowment maps its whole
portfolio onto a system (docs/plans/2026-12-14-lab-portfolio-overlay.md): which stage of the chain its dollars
sit in, which frontier labs those companies have sourced ties to, which Risks of AI areas investors have raised
at those companies, and what the records show about the holder's say at each one.

Everything here is read from data/ (no network), so it can run in the weekly job after build_sim_params.py:
holdings.json, companies.json, value_chain.json, pathways.json, proposals.json, sim_params.json (ESG-critical
filings), ai_effects.json, effect_asks.json, asks.json, alignment_asks.json, fund_votes.json, and
lab_footprint.json (company-reported energy, water and emissions, researched by hand).
Computed by this site; not a forecast and not advice.
"""

import json
from collections import defaultdict
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def load(f, default=None):
    p = DATA / f
    return json.loads(p.read_text()) if p.exists() else default


# N-PX fund families (fund_votes.json) that belong to a tracked 13F manager (holdings.json).
FAMILY_OF = {
    "blackrock": "BlackRock (iShares)",
    "vanguard": "Vanguard",
    "parnassus-investments": "Parnassus",
    "domini-impact-investments": "Domini",
    "impax": "Impax (Pax)",
    "nuveen-tiaa": "TIAA-CREF",
}


def main():
    H = load("holdings.json")
    C = {c["ticker"]: c for c in load("companies.json")}
    VC = load("value_chain.json")
    PW = load("pathways.json")
    P = load("proposals.json")
    SP = load("sim_params.json")
    E = load("ai_effects.json")
    EA = load("effect_asks.json")
    A = load("asks.json")
    AL = load("alignment_asks.json")
    FV = load("fund_votes.json")
    FP = load("lab_footprint.json", {"companies": {}})

    critical = set(SP.get("critical_ids", []))
    area_by_label = {a["label"]: a["id"] for a in E["areas"]}

    # Context and framework layers, per Risks of AI area.
    recurring = defaultdict(int)
    for ask in A["asks"]:
        recurring[ask["category"]] += 1
    areas = []
    for a in E["areas"]:
        pol = [p for e in a["effects"] for p in e["policy"]]
        binding = sum(1 for p in pol if p.get("status") in ("in force", "adopted, not yet in force"))
        areas.append({
            "id": a["id"],
            "label": a["label"],
            "effects": len(a["effects"]),
            "evidence": sum(len(e["evidence"]) for e in a["effects"]),
            "rules_binding": binding,
            "rules_other": len(pol) - binding,
            "formal_asks": len(EA["areas"].get(a["id"], {}).get("items", [])),
            "recurring_asks": recurring.get(a["id"], 0),
            "lab_asks": len(AL["asks"]) if a["id"] == "frontier-safety" else 0,
        })

    # Company-to-lab ties from Routes to labs: the strongest tie per lab, with its type.
    pc = {x["id"]: x["ticker"].split("/")[-1].strip() for x in PW["public_companies"]}
    ties = defaultdict(dict)
    for t in PW["ties"]:
        tk = pc.get(t["from"])
        if not tk:
            continue
        cur = ties[tk].get(t["to"])
        if cur is None or (t.get("strength") or 0) > cur[0]:
            ties[tk][t["to"]] = [t.get("strength") or 0, t["type"]]

    # AI proposals per company: areas raised and average support, leaving out ESG-critical filings.
    raised = defaultdict(lambda: defaultdict(int))
    support = defaultdict(list)
    for p in P["proposals"]:
        if p["id"] in critical:
            continue
        raised[p["company"]][area_by_label[p["topic"]]] += 1
        if p.get("status") == "voted" and p.get("support_pct") is not None:
            support[p["company"]].append(p["support_pct"])

    held = sorted({h["company"] for h in H["holdings"]})
    companies = {}
    for tk in held:
        c = C[tk]
        m = c.get("matrix", {})
        s = support.get(tk, [])
        row = {
            "name": c["name"],
            "id": c["id"],
            "tier": c["tier"],
            "route": c.get("route_status"),
            "control": m.get("Voting control", {}).get("label"),
            "control_text": (c.get("control") or {}).get("text"),
            "deadline": c.get("next_proposal_deadline"),
            "labs": ties.get(tk, {}),
            "areas": dict(raised.get(tk, {})),
            "proposals": sum(raised.get(tk, {}).values()),
            "voted": len(s),
            "support_mean": round(sum(s) / len(s), 1) if s else None,
        }
        fp = FP["companies"].get(tk)
        if fp:
            row["footprint"] = fp
        companies[tk] = row

    # Rank of each holder's stake in each company among the tracked holders (1 = largest share of the company).
    by_co = defaultdict(list)
    for h in H["holdings"]:
        if h.get("ownership_pct") is not None:
            by_co[h["company"]].append((h["ownership_pct"], h["investor"]))
    rank = {}
    for tk, rows in by_co.items():
        for i, (_, inv) in enumerate(sorted(rows, reverse=True)):
            rank[(tk, inv)] = [i + 1, len(rows)]

    # Fund-family votes (N-PX) on AI proposals at each company, for managers whose funds are in fund_votes.json.
    votes = defaultdict(lambda: defaultdict(lambda: {"for": 0, "n": 0}))
    for v in FV["summary"]:
        if v["vote"] in ("NEEDS_CHECK",) or v["proposal_id"] in critical:
            continue
        cell = votes[v["family"]][v["company"]]
        cell["n"] += 1
        cell["for"] += 1 if v["vote"] == "FOR" else 0

    holders = []
    for inv in H["investors"]:
        pos = [h for h in H["holdings"] if h["investor"] == inv["id"]]
        if not pos:
            continue
        fam = FAMILY_OF.get(inv["id"])
        holders.append({
            "id": inv["id"],
            "name": inv["name"],
            "period": inv.get("report_period"),
            "not_current": bool(inv.get("not_current")),
            "basis": pos[0].get("pct_basis"),
            "source_url": inv.get("filing_url"),
            "family": fam,
            "votes": {k: v for k, v in votes.get(fam, {}).items()} if fam else {},
            # [ticker, value in US dollars, % of the 13F's reported value, % of the company, rank among tracked holders]
            "positions": sorted(
                [[h["company"], h["value_usd"], h["pct_of_portfolio"], h["ownership_pct"], rank.get((h["company"], inv["id"]))] for h in pos],
                key=lambda r: -(r[1] or 0),
            ),
        })

    out = {
        "about": "Built by scripts/build_lab_portfolio.py from data/ for the Visual lab's portfolio overlay; do not edit. Computed by this site; not a forecast and not advice.",
        "built": date.today().isoformat(),
        "as_of_quarter": H.get("as_of_quarter"),
        "holdings_note": H.get("note"),
        "tiers": [{"id": t["id"], "label": t["label"], "order": t["order"]} for t in VC["tiers"]],
        "labs": [{"id": x["id"], "name": x["name"], "status": x["status"]} for x in PW["labs"]],
        "areas": areas,
        "companies": companies,
        "holders": holders,
        "footprint_about": FP.get("about"),
    }
    (DATA / "lab_portfolio.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"lab_portfolio.json: {len(holders)} holders, {len(companies)} companies, {len(areas)} areas, "
          f"{sum(1 for c in companies.values() if 'footprint' in c)} with a reported footprint")


if __name__ == "__main__":
    main()
