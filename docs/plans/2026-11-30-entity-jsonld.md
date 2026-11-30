# One JSON-LD file per entity, each with a permanent UUID

## The owner's words (2026-11-30)

> "have each node/enties have its own jason ld make sure each node jason ld inluldes a uuid so it scan be a fixed referce point so that down the line if i refename cetrain nodes the uuid remains fixed"

Context: the same day she asked whether the Common Impact Data Standard (CIDS) fits the graph. The answer was "partly", via a JSON-LD export with a mixed vocabulary.

This round changes data and build only. There are no page changes. The UI session may later link to the entity files.

## What exists today

- `scripts/build_graph.py` writes `data/graph.json`. The file has 1,166 nodes, each with a readable string id (`co-MSFT`, `org-metr`, `ev-seoul-frontier-commitments`), and 2,137 edges.
- Ids come from the source files and sometimes change, for example when two proposal records merge or a slug is fixed. Labels (display names) change more often.
- `scripts/build.mjs` copies all of `data/`, subfolders included, into `dist/`.

## What changes

### 1. Permanent UUIDs: `data/entity_ids.json`

The registry is `{ "about", "entities": { "<uuid>": {"id": current id, "label": current label, "type", "first_seen": date, "aliases": [former ids], "retired": bool} } }`.

- **Assignment.** Each entity gets a random UUID (version 4) the first time the build sees it. The UUID never changes and is never reused.
- **Renaming a label.** Nothing changes; the UUID follows the id.
- **Changing an id.** `python3 scripts/rename_entity.py OLD NEW` moves the UUID to the new id and records the old id in `aliases`. The build also treats an alias as the same entity, so an old id that comes back finds its UUID.
- **Retired entities.** If an id disappears, its entry stays with `"retired": true`. Its UUID is never given to anything else. The build prints a warning naming it, so a rename that should have used the script is caught.
- **Build checks.** Every node has a UUID. No UUID belongs to two ids. The registry only grows: an existing UUID is never deleted or changed.
- **In graph.json.** Every node gets a `uuid` field, and the page can use it.

### 2. One JSON-LD file per entity: `data/entities/<uuid>.jsonld`

The `@id` is the file's own public address: `https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/<uuid>.jsonld`.

Each file holds:
- **Identity:** `dcterms:identifier` (the UUID), `vocab:siteId` (the current readable id), `rdfs:label`, and `@type`.
- **Properties:** the node's properties, under the shared context.
- **Relationships:** every edge that touches the entity, with direction. Each edge is a small statement object: `{relation, subject, object, prov:wasDerivedFrom (source_url), vocab:quote, dcterms:date, vocab:basis, vocab:reviewStatus, note}`.
  - Relationships carry their own source and review status. Plain JSON-LD can't attach these to a bare link, so each relationship is written as a node of its own (reification).
  - The other end of each relationship is referred to by its UUID-based `@id`, so references survive renames.

### 3. Shared files

- `data/context.jsonld` holds one shared `@context`. Each entity file points to it.
- `data/entities/index.jsonld` lists every entity: UUID, current id, label, type, file.

### 4. Vocabulary (how the context maps types and relations)

| This graph | Term |
|---|---|
| company, lab, coalition | `cids:Organization` (also `vocab:FrontierLab` for labs, `org:OrganizationalCollaboration` for coalitions) |
| investor | `cids:FinancialOrganization` |
| research, advocacy and consumer organization | `cids:SocialPurposeOrganization`; standards bodies `cids:StandardsOrganization`; government institutes also `schema:GovernmentOrganization` |
| person | `cids:Person` |
| proposal, policy event, response, public event | `vocab:ShareholderProposal`, `vocab:PolicyEvent`, `vocab:Response`, `vocab:PublicEvent` (CIDS has no terms for these) |
| `member of` | `org:memberOf` |
| `works at` | `schema:worksFor` |
| all other relations | `vocab:<relation in camelCase>`, defined in the context with the readable label |
| source_url | `prov:wasDerivedFrom` |

- CIDS terms come from the published ontology, v3.2.1: https://ontology.commonapproach.org/cids#.
- `vocab:` is this site's own namespace: `https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/vocab#`.

### 5. What stays the same

- Source files stay as they are and are still edited by hand.
- graph.json stays the page's data. The JSON-LD files are an export made from it by the same build.

## Tasks

| # | Task | Files | Check |
|---|---|---|---|
| 1 | Registry, rename script, uuid on graph nodes | `data/entity_ids.json`, `scripts/build_graph.py`, `scripts/rename_entity.py` | Tests: rebuilding twice gives identical UUIDs; a rename keeps the UUID and records the alias; a removed id is retired, not deleted; a duplicate UUID stops the build |
| 2 | JSON-LD export | `scripts/build_jsonld.py` (run at the end of build_graph), `data/context.jsonld`, `data/entities/` | Every file parses as JSON. A JSON-LD expansion of a sample with pyld (if available), or a structural check: each @id resolves to a file, and each relationship's other end exists |
| 3 | Docs | SOURCES.md, DESIGN.md (data section), STATE.md | Review |
