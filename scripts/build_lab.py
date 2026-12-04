"""Visual lab data -> data/lab.json. Experimental views of how the AI landscape is changing and where power sits.

Sources (each figure on the page names its own):
  FRED (Federal Reserve Bank of St. Louis), public CSV, no key: chips, power, prices, jobs, equity and credit spreads.
  Epoch AI, "Large-Scale AI Models" (CC BY): models trained with more than 10^23 FLOP, with organization, country,
    date, training compute and how the weights were released.
  This site's own data: data/inventory.json (laws, soft law, commitments, investor actions by Effects of AI area),
    data/graph.json (sourced ties), data/proposals.json and data/holdings.json, data/lab_events.json (credit and
    insurance events, hand-collected with links).

A source that cannot be reached keeps its last values, so the page never loses a figure to a network error.
"""

import csv
import io
import json
import time
import urllib.request
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
UA = {"User-Agent": "shareholder-advocacy-ai-landscape/1.0 (+https://github.com/sophiaquinlanware/shareholder-advocacy-ai-landscape)"}

FRED = [
    # id, label, unit, group, start
    ("IPG3344S", "Semiconductor and electronic component output", "index, 2017 = 100", "build", "2016-01-01"),
    ("PRPWRCONS", "Private construction spending on power", "US$ millions, annual rate", "build", "2016-01-01"),
    ("IPG2211S", "Electric power generation output", "index, 2017 = 100", "build", "2016-01-01"),
    ("APU000072610", "Average US electricity price", "US$ per kWh", "build", "2016-01-01"),
    ("CES6054150001", "Jobs in computer systems design", "thousands", "build", "2016-01-01"),
    ("NASDAQCOM", "Nasdaq Composite index", "index", "build", "2016-01-01"),
    ("BAMLC0A4CBBB", "BBB corporate bond spread", "percentage points over Treasuries", "credit", "2023-12-01"),
    ("BAMLH0A0HYM2", "High-yield (junk) bond spread", "percentage points over Treasuries", "credit", "2023-12-01"),
    ("BAMLH0A3HYC", "CCC and lower bond spread", "percentage points over Treasuries", "credit", "2023-12-01"),
]
EPOCH = "https://epoch.ai/data/large_scale_ai_models.csv"
AREA_TYPES = ["investor_action", "voluntary_commitment", "soft_law", "binding_law"]


def get(url, timeout=60):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def load(name, default=None):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else default


def fred(old):
    out = []
    for sid, label, unit, group, start in FRED:
        try:
            text = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}").decode()
            rows = [r for r in csv.reader(io.StringIO(text))][1:]
            by_month = defaultdict(list)
            for d, v in rows:
                if d >= start and v not in (".", ""):
                    by_month[d[:7]].append(float(v))
            pts = [[m, round(sum(v) / len(v), 4)] for m, v in sorted(by_month.items())]
            out.append({"id": sid, "label": label, "unit": unit, "group": group, "points": pts,
                        "url": f"https://fred.stlouisfed.org/series/{sid}"})
        except Exception as e:
            print(f"  FRED {sid}: kept last values ({e})")
            prev = next((s for s in (old or {}).get("fred", []) if s["id"] == sid), None)
            if prev:
                out.append(prev)
        time.sleep(0.3)
    return out


def epoch(old):
    try:
        rows = list(csv.DictReader(io.StringIO(get(EPOCH, 120).decode("utf-8", "ignore"))))
    except Exception as e:
        print(f"  Epoch: kept last values ({e})")
        return (old or {}).get("epoch")
    years = list(range(2020, date.today().year + 1))
    compute = defaultdict(Counter)   # year -> org -> FLOP
    count = defaultdict(Counter)
    open_w = Counter()
    known = Counter()
    country = defaultdict(Counter)
    for r in rows:
        y = int((r.get("Publication date") or "0")[:4] or 0)
        if y not in years:
            continue
        orgs = [o.strip() for o in (r.get("Organization") or "").split(",") if o.strip()] or ["Not recorded"]
        orgs = list(dict.fromkeys(orgs))
        try:
            flop = float(r.get("Training compute (FLOP)") or 0)
        except ValueError:
            flop = 0
        for o in orgs:
            compute[y][o] += flop / len(orgs)
            count[y][o] += 1 / len(orgs)
        acc = (r.get("Model accessibility") or "").strip()
        if acc:
            known[y] += 1
            if acc.startswith("Open weights"):
                open_w[y] += 1
        cs = list(dict.fromkeys(c.strip() for c in (r.get("Country (of organization)") or "").split(",") if c.strip()))
        for c in cs or ["Not recorded"]:
            c = {"United States of America": "United States"}.get(c, c)
            country[y][c if c in ("United States", "China") else "Elsewhere"] += 1 / max(1, len(cs))
    points = []
    for r in rows:
        d = (r.get("Publication date") or "")[:10]
        try:
            flop = float(r.get("Training compute (FLOP)") or 0)
        except ValueError:
            flop = 0
        if len(d) >= 7 and flop > 0 and int(d[:4]) in years:
            cs = (r.get("Country (of organization)") or "").split(",")[0].strip()
            acc = (r.get("Model accessibility") or "").strip()
            points.append({"m": r.get("Model"), "d": d, "f": flop, "o": (r.get("Organization") or "").split(",")[0].strip(),
                           "c": {"United States of America": "United States"}.get(cs, cs if cs == "China" else ("Elsewhere" if cs else "Not recorded")),
                           "w": "open" if acc.startswith("Open weights") else ("closed" if acc else "unknown")})
    total = Counter()
    for y in years:
        total.update(compute[y])
    top = [o for o, _ in total.most_common(12)]
    return {
        "source": "Epoch AI, Large-Scale AI Models (models trained with more than 10^23 FLOP)",
        "url": "https://epoch.ai/data/large-scale-ai-models",
        "fetched": date.today().isoformat(),
        "n": sum(1 for r in rows if (r.get("Publication date") or "")[:4].isdigit() and int(r["Publication date"][:4]) in years),
        "years": years,
        "orgs": top,
        "compute_share": {o: [round(100 * compute[y][o] / (sum(compute[y].values()) or 1), 2) for y in years] for o in top},
        "models": {o: [round(count[y][o], 1) for y in years] for o in top},
        "total_models": [round(sum(count[y].values())) for y in years],
        "open_share": [round(100 * open_w[y] / known[y], 1) if known[y] else None for y in years],
        "open_n": [known[y] for y in years],
        "points": points,
        "country": {c: [round(country[y][c], 1) for y in years] for c in ("United States", "China", "Elsewhere")},
    }


def terrain():
    inv = load("inventory.json")
    areas = [{"id": a["id"], "label": a["label"]} for a in inv["areas"]]
    years = list(range(2016, date.today().year + 1))
    grid = {t: {a["id"]: [0] * len(years) for a in areas} for t in AREA_TYPES}
    totals = {t: [0] * len(years) for t in AREA_TYPES}
    for r in inv["instruments"]:
        if r.get("status") == "withdrawn" or not r.get("date"):
            continue
        y = int(r["date"][:4])
        t = r["instrument_type"]
        if r.get("areas"):
            for i, yy in enumerate(years):
                if yy >= y:
                    totals[t][i] += 1
        for tag in r.get("areas", []):
            for i, yy in enumerate(years):
                if yy >= y:
                    grid[t][tag["area"]][i] += 1
    return {"years": years, "areas": areas, "types": AREA_TYPES, "grid": grid, "totals": totals,
            "note": "Cumulative count of instruments on record by the end of each year, by the Effects of AI area they cover. Withdrawn instruments and proposals not yet adopted as law are left out; an instrument covering several areas counts once in each."}


GROUP_OF = {"investor": "Investors", "coalition": "Coalitions", "company": "Companies", "lab": "Frontier labs",
            "response": "Companies", "regulator": "Government", "policy": "Government", "proposal": "Proposals",
            "organization": "Research and civil society", "public": "Research and civil society", "person": "People"}


def chord():
    g = load("graph.json")
    t = {n["id"]: GROUP_OF.get(n.get("type")) for n in g["nodes"]}
    groups = ["Investors", "Coalitions", "Proposals", "Companies", "Frontier labs", "Government", "Research and civil society", "People"]
    m = [[0] * len(groups) for _ in groups]
    kinds = defaultdict(Counter)
    for e in g["edges"]:
        a, b = t.get(e["source"]), t.get(e["target"])
        if a in groups and b in groups:
            m[groups.index(a)][groups.index(b)] += 1
            kinds[f"{a}|{b}"][e.get("type")] += 1
    return {"groups": groups, "matrix": m, "edges": sum(map(sum, m)),
            "top_kinds": {k: v.most_common(3) for k, v in kinds.items()}}


def stakes():
    """Average support for AI proposals each year (filers critical of ESG left out), next to the Big Three's stake."""
    props = load("proposals.json")["proposals"]
    inv = load("inventory.json")
    left = set(inv["validation"].get("left_out_critical_of_esg", []))
    by_year = defaultdict(list)
    by_co = defaultdict(list)
    for p in props:
        if p["id"] in left or p.get("support_pct") is None:
            continue
        by_year[p["year"]].append(p["support_pct"])
        by_co[p["company"]].append((p["year"], p["support_pct"]))
    h = load("holdings.json")
    big3 = defaultdict(float)
    for x in h["holdings"]:
        if x["investor"] in ("blackrock", "vanguard", "state-street") and x.get("ownership_pct") is not None:
            big3[x["company"]] += x["ownership_pct"]
    return {"support": [{"year": y, "n": len(v), "mean": round(sum(v) / len(v), 1)} for y, v in sorted(by_year.items())],
            "big3": {k: round(v, 1) for k, v in sorted(big3.items(), key=lambda kv: -kv[1])},
            "by_company": {k: {"n": len(v), "mean": round(sum(x[1] for x in v) / len(v), 1), "from": min(x[0] for x in v), "to": max(x[0] for x in v)} for k, v in by_co.items()},
            "as_of": h.get("as_of_quarter")}


def main():
    old = load("lab.json", {})
    out = {
        "about": "Built by scripts/build_lab.py for the Visual lab; do not edit.",
        "built": date.today().isoformat(),
        "fred": fred(old),
        "epoch": epoch(old),
        "terrain": terrain(),
        "chord": chord(),
        "stakes": stakes(),
        "events": load("lab_events.json", {}).get("events", []),
        "law_dates": [{"date": e["date"], "title": e["title"], "region": e.get("region"), "url": e.get("source_url")}
                      for e in load("causality.json")["events"] if e.get("kind") == "rule" and e.get("date", "") >= "2016"],
    }
    (DATA / "lab.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"lab.json: {len(out['fred'])} FRED series, {out['epoch']['n'] if out['epoch'] else 0} Epoch models, "
          f"{out['chord']['edges']} ties, {len(out['events'])} events")


if __name__ == "__main__":
    main()
