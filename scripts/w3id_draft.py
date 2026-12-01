"""Draft the files for a w3id.org registration (docs/plans/2026-11-30-w3id.md).

Run: python3 scripts/w3id_draft.py   (after setting W3ID_NAME in scripts/linked_data_config.py)
Writes docs/w3id/<name>/.htaccess and docs/w3id/<name>/README.md: the two files a pull request to
https://github.com/perma-id/w3id.org adds as the folder <name>/. Nothing is sent anywhere; opening the pull request is
a separate, public step the owner approves.

Redirects (HTTP 303 "see other": the identifier names a thing, the target is a document about it):
  /<name>/entity/<uuid>         -> data/entities/<uuid>.jsonld
  /<name>/relationship/<uuid>   -> data/relationships/<uuid>.jsonld
  /<name>/vocab                 -> data/vocab/vocab.jsonld for JSON-LD requests, else the readable page data/vocab/
  /<name>/context               -> data/context.jsonld
  /<name>/graph                 -> data/graph.jsonld (everything in one file)
  /<name>/                      -> the site
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import linked_data_config as cfg  # noqa: E402

UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"


def main():
    name = cfg.W3ID_NAME
    if not name or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name):
        raise SystemExit("Set W3ID_NAME in scripts/linked_data_config.py first (lowercase letters, digits, hyphens).")
    site = cfg.SITE
    htaccess = f"""# w3id.org/{name}: permanent identifiers for the Shareholder Advocacy AI Landscape linked data.
# Source: {site}  (vocabulary: {site}data/vocab/)
Options +FollowSymLinks
RewriteEngine on

# Entities and relationships: the identifier names the thing; 303 to the JSON-LD document about it.
RewriteRule ^entity/({UUID})$ {site}data/entities/$1.jsonld [R=303,L]
RewriteRule ^relationship/({UUID})$ {site}data/relationships/$1.jsonld [R=303,L]

# Vocabulary (hash IRIs, e.g. /{name}/vocab#leadFiler): JSON-LD for machines, the readable page for people.
RewriteCond %{{HTTP_ACCEPT}} application/ld\\+json [OR]
RewriteCond %{{HTTP_ACCEPT}} application/json
RewriteRule ^vocab/?$ {site}data/vocab/vocab.jsonld [R=303,L]
RewriteRule ^vocab/?$ {site}data/vocab/ [R=303,L]

# The shared JSON-LD context and the whole graph in one file.
RewriteRule ^context/?$ {site}data/context.jsonld [R=303,L]
RewriteRule ^graph/?$ {site}data/graph.jsonld [R=303,L]

# Anything else: the site.
RewriteRule ^.*$ {site} [R=302,L]
"""
    readme = f"""# {name}

Permanent identifiers for the linked data of the Shareholder Advocacy AI Landscape, a public map of investor
engagement on AI: entities, relationships and the vocabulary that describes them.

- Homepage: {site}
- Vocabulary: https://w3id.org/{name}/vocab
- Entity: https://w3id.org/{name}/entity/{{uuid}}
- Relationship: https://w3id.org/{name}/relationship/{{uuid}}

## Maintainer

- GitHub: @sophiaquinlanware
"""
    out = ROOT / "docs" / "w3id" / name
    out.mkdir(parents=True, exist_ok=True)
    (out / ".htaccess").write_text(htaccess)
    (out / "README.md").write_text(readme)
    print(f"Wrote {out / '.htaccess'} and {out / 'README.md'}")


if __name__ == "__main__":
    main()
