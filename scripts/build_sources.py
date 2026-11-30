"""Every outside site this site cites -> data/sources.json.

Walks every data file, collects each web address, and counts the records citing each publishing site (the web
address's host, without "www."). Overview pages used only to find records, not cited on any one record, are kept by
hand in data/discovery_sources.json and listed beside them. Run in the weekly job, after the other builders.
"""

import json
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlparse

DATA = Path(__file__).resolve().parent.parent / "data"
SKIP = {"sources.json"}


def urls(x):
    if isinstance(x, str):
        if x.startswith(("http://", "https://")):
            yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from urls(v)
    elif isinstance(x, list):
        for v in x:
            yield from urls(v)


def main():
    pages = defaultdict(set)
    files = defaultdict(set)
    for f in sorted(DATA.glob("*.json")):
        if f.name in SKIP:
            continue
        try:
            data = json.loads(f.read_text())
        except ValueError:
            continue
        for u in urls(data):
            host = (urlparse(u).hostname or "").lower().removeprefix("www.")
            if not host or host.endswith("github.io"):
                continue
            pages[host].add(u.split("#")[0])
            files[host].add(f.stem)
    rows = [{"site": h, "pages": len(p), "files": sorted(files[h])} for h, p in pages.items()]
    rows.sort(key=lambda r: (-r["pages"], r["site"]))
    disc = json.loads((DATA / "discovery_sources.json").read_text()) if (DATA / "discovery_sources.json").exists() else {"sources": []}
    out = {
        "note": "Built by scripts/build_sources.py from every web address in data/. A site's count is the number of distinct pages cited.",
        "sites": rows,
        "total_pages": sum(r["pages"] for r in rows),
        "discovery": disc.get("sources", []),
    }
    (DATA / "sources.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"{len(rows)} sites, {out['total_pages']} pages")


if __name__ == "__main__":
    main()
