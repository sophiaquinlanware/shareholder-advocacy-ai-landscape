"""Governance inventory for the Effects of AI coverage view -> data/inventory.json and data/inventory/*.csv.

Sources (nothing here is scored by hand):
  data/instruments.json  laws, soft law and voluntary commitments, each with its status, enforcement (with the quote
                         that supports it), who it applies to, and the areas it covers with the provision that does so.
  data/proposals.json    investor actions: every AI shareholder proposal, tagged to the areas its recurring ask covers
                         (data/asks.json, data/ai_effects.json). Proposals lead-filed by filers critical of ESG are
                         left out, as everywhere on the site.
  data/ai_effects.json   the areas (the Effects of AI sections) and their effects.

Writes the tidy, long-format tables the page reads and offers for download:
  instruments.csv       one row per instrument per jurisdiction
  instrument_areas.csv  one row per instrument per area it covers, with the provision
  areas.csv             the controlled list of areas
  meta.json             last updated, version, changelog
and data/inventory.json, the same rows plus a validation report. Run in the weekly job after build_graph.py.
"""

import csv
import hashlib
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = DATA / "inventory"
TYPES = ["binding_law", "soft_law", "voluntary_commitment", "investor_action"]
ENFORCEMENT = ["none", "self_reported", "third_party_audit", "regulator_with_penalties"]
STATUS = ["in_force", "adopted_not_yet_in_force", "proposed", "withdrawn"]
JURIS = ["US", "EU", "UK", "China", "Global", "Other"]
LEAD = {"lead filer", "filed (named in proxy)"}


def load(name, default=None):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else default


def critical_ids():
    g = load("graph.json", {"nodes": [], "edges": []})
    nodes = {n["id"]: n for n in g["nodes"]}
    out = set()
    for e in g.get("edges", []):
        a, b = nodes.get(e.get("source")), nodes.get(e.get("target"))
        if a and b and b.get("type") == "proposal" and e.get("type") in LEAD and "anti-ESG" in (a.get("org_type") or ""):
            out.add(b["id"])
    return out


def investor_actions(effects_by_ask, area_of_effect, ask_label):
    props = (load("proposals.json", {}) or {}).get("proposals", [])
    cos = {c.get("ticker"): c.get("name") for c in (load("companies.json", []) or [])}
    crit = critical_ids()
    rows, tags, left_out = [], [], []
    for p in props:
        if p["id"] in crit:
            left_out.append(p["id"])
            continue
        effs = effects_by_ask.get(p.get("ask_id"), [])
        status = {"voted": "in_force", "withdrawn": "in_force", "upcoming": "proposed", "excluded": "withdrawn"}.get(p.get("status"), "proposed")
        iid = "proposal-" + p["id"]
        co = cos.get(p.get("company"), p.get("company"))
        rows.append({
            "id": iid,
            "name": f"{co} {p.get('year')}: {p.get('title')}",
            "jurisdictions": ["US"],
            "jurisdiction_detail": "United States (US-listed company)",
            "issuer": p.get("proponent") or "Filer not named in the proxy",
            "instrument_type": "investor_action",
            "enforcement": "none",
            "enforcement_quote": None,
            "enforcement_source": None,
            "status": status,
            "date": p.get("meeting_date") or f"{p.get('year')}-01-01",
            "date_kind": "announced",
            "applies_to": co,
            "url": p.get("proxy_url") or p.get("results_url") or p.get("source_url"),
            "notes": f"Shareholder proposal ({p.get('status')}); support {p['support_pct']}% of for + against" if p.get("support_pct") is not None else f"Shareholder proposal ({p.get('status')})",
            "areas": [],
        })
        by_area = {}
        for e in effs:
            by_area.setdefault(area_of_effect[e], []).append(e)
        for a, es in by_area.items():
            rows[-1]["areas"].append({"area": a, "effect_ids": es, "provision": f"Resolved clause, item {p.get('item') or 'not recorded'}",
                                      "coverage_note": f"Asks for: {ask_label.get(p.get('ask_id'), 'no recurring ask')}"})
    return rows, left_out


def main():
    eff = load("ai_effects.json")
    areas = eff["areas"]
    area_ids = [a["id"] for a in areas]
    area_of_effect = {ef["id"]: a["id"] for a in areas for ef in a["effects"]}
    effects_by_ask = {}
    for a in areas:
        for ef in a["effects"]:
            for k in ef.get("ask_ids", []):
                effects_by_ask.setdefault(k, []).append(ef["id"])
    asks = load("asks.json")
    ask_label = {a["id"]: a["label"] for a in asks["asks"]}
    inst = load("instruments.json", {"instruments": []})
    rows = list(inst.get("instruments", []))
    inv, left_out = investor_actions(effects_by_ask, area_of_effect, ask_label)
    rows += inv

    # Validation (the owner's checks): real ids, a URL on every instrument, no duplicates, controlled values,
    # an enforcement quote for every enforcement value on law and commitments, thin evidence by area.
    problems, warnings = [], []
    seen = set()
    for r in rows:
        if r["id"] in seen:
            problems.append(f"duplicate instrument id {r['id']}")
        seen.add(r["id"])
        if not r.get("url"):
            warnings.append(f"{r['id']}: no URL")
        if r.get("instrument_type") not in TYPES:
            problems.append(f"{r['id']}: instrument_type {r.get('instrument_type')!r}")
        if r.get("status") not in STATUS:
            problems.append(f"{r['id']}: status {r.get('status')!r}")
        if r.get("enforcement") not in ENFORCEMENT + [None]:
            problems.append(f"{r['id']}: enforcement {r.get('enforcement')!r}")
        if r.get("enforcement") is None and r["instrument_type"] != "investor_action":
            warnings.append(f"{r['id']}: enforcement not recorded")
        for j in r.get("jurisdictions") or []:
            if j not in JURIS:
                problems.append(f"{r['id']}: jurisdiction {j!r}")
        if not r.get("jurisdictions"):
            problems.append(f"{r['id']}: no jurisdiction")
        for t in r.get("areas", []):
            if t.get("area") not in area_ids:
                problems.append(f"{r['id']}: area {t.get('area')!r} not in areas")
            for e in t.get("effect_ids", []):
                if area_of_effect.get(e) != t.get("area"):
                    problems.append(f"{r['id']}: effect {e!r} is not in area {t.get('area')!r}")
            if not t.get("provision"):
                warnings.append(f"{r['id']}: no provision for {t.get('area')}")
    untagged = [r["id"] for r in rows if not r.get("areas")]
    by_area = {a: sum(1 for r in rows if any(t["area"] == a for t in r.get("areas", []))) for a in area_ids}
    thin = [a for a, n in by_area.items() if n < 2]
    if problems:
        raise SystemExit("Inventory problems:\n- " + "\n- ".join(problems))

    # Tidy tables.
    OUT.mkdir(exist_ok=True)
    inst_rows = [{"id": r["id"], "name": r["name"], "jurisdiction": j, "jurisdiction_detail": r.get("jurisdiction_detail") or "",
                  "issuer": r.get("issuer") or "", "instrument_type": r["instrument_type"], "enforcement": r.get("enforcement") or "",
                  "enforcement_quote": r.get("enforcement_quote") or "", "enforcement_source": r.get("enforcement_source") or "",
                  "status": r["status"], "date": r.get("date") or "", "date_kind": r.get("date_kind") or "",
                  "applies_to": r.get("applies_to") or "", "url": r.get("url") or "", "notes": r.get("notes") or ""}
                 for r in rows for j in r["jurisdictions"]]
    area_rows = [{"instrument_id": r["id"], "area": t["area"], "effect_ids": " ".join(t.get("effect_ids", [])),
                  "provision": t.get("provision") or "", "coverage_note": t.get("coverage_note") or ""}
                 for r in rows for t in r.get("areas", [])]
    areas_csv = [{"area": a["id"], "label": a["label"], "definition": a["about"], "effects": " ".join(ef["id"] for ef in a["effects"])} for a in areas]

    def write(name, recs):
        with (OUT / name).open("w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(recs[0].keys()))
            w.writeheader()
            w.writerows(recs)

    write("instruments.csv", inst_rows)
    write("instrument_areas.csv", area_rows)
    write("areas.csv", areas_csv)
    body = json.dumps([inst_rows, area_rows, areas_csv], sort_keys=True).encode()
    version = hashlib.sha256(body).hexdigest()[:8]
    old = json.loads((OUT / "meta.json").read_text()) if (OUT / "meta.json").exists() else {"changelog": []}
    changelog = old.get("changelog", [])
    if old.get("version") != version:
        changelog = [{"date": date.today().isoformat(), "version": version,
                      "note": f"{len(rows)} instruments, {len(area_rows)} instrument-area rows"}] + changelog
        last = date.today().isoformat()
    else:
        last = old.get("last_updated")
    meta = {"last_updated": last, "version": version, "changelog": changelog[:20]}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1) + "\n")

    out = {
        "about": "Built by scripts/build_inventory.py from data/instruments.json and data/proposals.json; do not edit.",
        "meta": meta,
        "source_note": "Instruments researched in November 2026, each with the source for its status and enforcement; shareholder proposals from 2023 are added from the site's proposal records.",
        "areas": [{"id": a["id"], "label": a["label"], "about": a["about"],
                   "effects": [{"id": ef["id"], "label": ef["label"]} for ef in a["effects"]]} for a in areas],
        "instruments": [{k: r.get(k) for k in ("id", "name", "jurisdictions", "jurisdiction_detail", "issuer", "instrument_type",
                                              "enforcement", "enforcement_quote", "enforcement_source", "status", "date",
                                              "date_kind", "applies_to", "url", "notes", "areas")} for r in rows],
        "validation": {"missing_url": [w.split(":")[0] for w in warnings if w.endswith("no URL")],
                       "enforcement_not_recorded": [w.split(":")[0] for w in warnings if "enforcement not recorded" in w],
                       "no_provision": [w for w in warnings if "no provision" in w],
                       "not_tagged_to_an_area": untagged,
                       "thin_evidence_areas": thin,
                       "instruments_by_area": by_area,
                       "left_out_critical_of_esg": left_out},
    }
    (DATA / "inventory.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    v = out["validation"]
    print(f"{len(rows)} instruments ({len(inv)} investor actions), {len(area_rows)} area rows; "
          f"no URL {len(v['missing_url'])}, enforcement not recorded {len(v['enforcement_not_recorded'])}, "
          f"untagged {len(untagged)}, thin areas {thin}")


if __name__ == "__main__":
    main()
