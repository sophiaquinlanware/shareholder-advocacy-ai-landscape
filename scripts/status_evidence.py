"""Public statements that may show what became of a shareholder proposal. Writes data/status_evidence.json.

Why (Trillium, 2026-12-09): a proposal's status is often not public. Withdrawal agreements are usually private,
press releases are rare and joint announcements almost never happen, so a proposal can sit as "upcoming" or
"withdrawn, reason not recorded" long after it was settled. The best indirect signals are what the company and the
filer say in public: press releases, filer statements and earnings calls.

For each proposal whose result is not settled in the data (upcoming, pending, excluded, or withdrawn without a
recorded commitment), this script looks in three places and keeps every hit as evidence for a person to read:

1. SEC EDGAR full-text search, at the company's own CIK, from January of the year before the meeting: 8-K and
   its press-release exhibits, DEFA14A (company soliciting material), DEF 14A, and PX14A6G (exempt solicitations,
   which filers use to publish their case). Queries: the filer's name; the proposal's key terms with "proposal".
   Needs SEC_USER_AGENT ("Name email", a GitHub secret); without it this source is skipped.
2. News and press releases: Google News search (RSS, no key) for the company, the filer and the proposal's terms.
3. Earnings-call transcripts the company itself publishes: URLs listed by ticker in data/transcript_sources.json.
   Only a short passage (under 25 words) and the link are kept; the transcript is not stored.

Nothing here changes a proposal's status. Each hit carries "signal" (withdrawal, commitment, vote, exclusion or
mention), read from the words around the match, and "reviewed": false until a person confirms it and edits
data/proposals.json by hand. Hits already in the file keep their review fields. A source that cannot be reached
keeps its last hits.
"""

import datetime as dt
import email.utils
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
UA_SEC = os.environ.get("SEC_USER_AGENT", "").strip()
UA_WEB = "shareholder-advocacy-ai-landscape/1.0 (+https://github.com/sophiaquinlanware/shareholder-advocacy-ai-landscape)"
FORMS = "8-K,DEFA14A,DEF 14A,PX14A6G"
STOP = set("""report reports on of and the a an to for in at its with by from into regarding about additional assess assessment
    board company companies shareholder shareholders stockholder proposal policy policies disclosure disclosures disclose
    risk risks related use using our their it as meeting""".split())
SUFFIX = re.compile(r"\b(inc|llc|lp|ltd|corp|corporation|company|investments?|investors?|management|asset|capital|advisors?|"
                    r"partners|fund|funds|trust|foundation|group|the|of|on|and|&)\b\.?", re.I)
SIGNALS = [
    ("withdrawal", re.compile(r"withdr[ae]w|withdrawn|withdrawal", re.I)),
    ("commitment", re.compile(r"\bagree(d|ment)\b|\bcommit(ted|ment|s)?\b|will (publish|disclose|report|issue)", re.I)),
    ("exclusion", re.compile(r"no-action|\bexclu(de|ded|sion)\b|14a-8\s*\((i|j)\)", re.I)),
    ("vote", re.compile(r"\bvot(e|ed|es|ing)\b|% of (the )?votes|support(ed)? by", re.I)),
]


def get(url, ua, tries=3, sleep=0.25):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "identity"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            time.sleep(sleep)
            return body.decode("utf-8", "replace")
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def load(name, default=None):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else default


def filer_name(p):
    """The first filer's distinctive name: "Parnassus Investments" -> "Parnassus", "AFL-CIO Reserve Fund" -> "AFL-CIO"."""
    raw = re.split(r"[;,/]| and | with ", str(p.get("proponent") or ""))[0]
    if not raw or "UNVERIFIED" in raw.upper():
        return None
    short = " ".join(SUFFIX.sub(" ", raw).split())
    return short if len(short) >= 3 else raw.strip()


def key_terms(p, n=3):
    words = [w for w in re.findall(r"[A-Za-z][A-Za-z\-]+", p.get("title") or "") if w.lower() not in STOP and len(w) > 2]
    return words[:n]


def signal(text):
    for name, rx in SIGNALS:
        if rx.search(text):
            return name
    return "mention"


def window(text, terms, words=24):
    """The shortest passage (at most `words` words) around the first sentence that names every term found."""
    flat = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text))
    for s in re.split(r"(?<=[.!?])\s+", flat):
        if all(t.lower() in s.lower() for t in terms if t):
            w = s.split()
            return " ".join(w[:words]) + ("…" if len(w) > words else "")
    return None


def targets(proposals):
    out = []
    for p in proposals:
        settled = p.get("status") == "voted" and p.get("outcome") not in (None, "pending")
        won = p.get("status") == "withdrawn" and p.get("outcome") == "commitment"
        if not (settled or won):
            out.append(p)
    return out


def edgar(p, cik, today):
    if not UA_SEC:
        return None  # skipped: no contact header for the SEC
    start = f"{int(p['year']) - 1}-01-01"
    who, terms = filer_name(p), key_terms(p, 2)
    queries = ([f'"{who}"'] if who else []) + ([" ".join(f'"{t}"' for t in terms) + ' "proposal"'] if terms else [])
    hits = []
    for q in queries:
        params = {"q": q, "ciks": cik.zfill(10), "forms": FORMS, "dateRange": "custom", "startdt": start, "enddt": today}
        data = json.loads(get("https://efts.sec.gov/LATEST/search-index?" + urllib.parse.urlencode(params), UA_SEC))
        for h in data.get("hits", {}).get("hits", [])[:8]:
            s = h["_source"]
            acc, doc = h["_id"].split(":", 1)
            url = f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{acc.replace('-', '')}/{doc}"
            text = ""
            if not doc.lower().endswith(".pdf"):
                try:
                    text = get(url, UA_SEC)
                except Exception:
                    pass
            passage = window(text, [who] if who and q == f'"{who}"' else terms) if text else None
            hits.append({"date": s.get("file_date"), "kind": "SEC filing", "source": f"{s.get('form')} filed by "
                         f"{re.sub(r'\s+\(CIK.*$', '', (s.get('display_names') or [''])[0]).strip()}",
                         "url": url, "query": q, "passage": passage, "signal": signal(passage or "")})
    return hits


def news(p, company, today):
    who, terms = filer_name(p), key_terms(p, 2)
    parts = [f'"{company}"'] + ([f'"{who}"'] if who else []) + terms + ["shareholder"]
    after = f"{int(p['year']) - 1}-01-01"
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": " ".join(parts) + f" after:{after}", "hl": "en-US", "gl": "US", "ceid": "US:en"})
    root = ET.fromstring(get(url, UA_WEB, sleep=1.0))
    hits = []
    for it in root.iter("item"):
        title = it.findtext("title") or ""
        if who and who.lower() not in title.lower() and not any(t.lower() in title.lower() for t in terms):
            continue  # keep headlines that name the filer or the ask, not every story about the company
        try:
            d = email.utils.parsedate_to_datetime(it.findtext("pubDate")).date().isoformat()
        except Exception:
            d = None
        src = it.find("source")
        hits.append({"date": d, "kind": "news or press release", "source": src.text if src is not None else "news",
                     "url": it.findtext("link"), "query": " ".join(parts), "passage": title, "signal": signal(title)})
    return hits[:10]


def transcripts(p, urls):
    who, terms = filer_name(p), key_terms(p, 2)
    hits = []
    for u in urls:
        try:
            text = get(u["url"], UA_WEB, sleep=1.0)
        except Exception as e:
            print(f"  transcript {u['url']}: {e}")
            continue
        for look in ([[who]] if who else []) + ([terms[:1] + ["shareholder"]] if terms else []):
            passage = window(text, look)
            if passage:
                hits.append({"date": u.get("date"), "kind": "earnings call", "source": u.get("label", "earnings call transcript"),
                             "url": u["url"], "query": " + ".join(look), "passage": passage, "signal": signal(passage)})
                break
    return hits


def merge(old, new):
    """Keep a person's review fields on hits already recorded; add new hits as unreviewed."""
    by = {(h["url"], h["query"]): h for h in old}
    out = []
    for h in new:
        prev = by.pop((h["url"], h["query"]), None)
        out.append({**h, "reviewed": prev.get("reviewed", False) if prev else False,
                    **({"review_note": prev["review_note"]} if prev and prev.get("review_note") else {}),
                    "first_seen": prev.get("first_seen") if prev else dt.date.today().isoformat()})
    return out + [h for h in by.values() if h.get("reviewed")]  # a reviewed hit stays even if search stops finding it


def main(only=None):
    today = dt.date.today().isoformat()
    props = load("proposals.json")["proposals"]
    cl = load("companies.json"); cos = {c["ticker"]: c for c in (cl["companies"] if isinstance(cl, dict) else cl)}
    tx = load("transcript_sources.json", {}).get("by_ticker", {})
    old = load("status_evidence.json", {}).get("proposals", {})
    out, checked = {}, {"sec": bool(UA_SEC), "news": True, "transcripts": sorted(tx)}
    for p in targets(props):
        if only and p["id"] not in only:
            continue
        c = cos.get(p["company"], {})
        prev = (old.get(p["id"]) or {}).get("evidence", [])
        found = []
        for name, fn in (("sec", lambda: edgar(p, c["cik"], today) if c.get("cik") else []),
                         ("news", lambda: news(p, c.get("name") or p["company"], today)),
                         ("transcripts", lambda: transcripts(p, tx.get(p["company"], [])))):
            try:
                got = fn()
                found += [h for h in prev if h["kind"] == "SEC filing"] if got is None else got
            except Exception as e:
                print(f"  {p['id']} {name}: kept last hits ({e})")
                kinds = {"sec": "SEC filing", "news": "news or press release", "transcripts": "earnings call"}
                found += [h for h in prev if h["kind"] == kinds[name]]
        ev = merge(prev, found)
        out[p["id"]] = {"company": p["company"], "title": p.get("title"), "filer": filer_name(p),
                        "status_now": p.get("status"), "outcome_now": p.get("outcome"),
                        "evidence": sorted(ev, key=lambda h: h.get("date") or "", reverse=True)}
        print(f"{p['id']}: {len(ev)} hits ({', '.join(sorted({h['signal'] for h in ev})) or 'none'})")
    doc = {"about": "Public statements that may show what became of a proposal whose result is not settled in "
                    "data/proposals.json. Found automatically by scripts/status_evidence.py; a hit is a lead for a "
                    "person to read, not a status. Signals are read from the words around the match.",
           "built": today, "sources_checked": checked, "proposals": {**({} if only is None else old), **out}}
    (DATA / "status_evidence.json").write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
