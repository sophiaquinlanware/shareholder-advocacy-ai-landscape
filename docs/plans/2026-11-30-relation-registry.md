# Relation registry, published vocabulary, and permanent relationship UUIDs

## The owner's words (2026-11-30)

> "We want a semantically viable and scalable system, utilizing best semantic web practices"
> "Should I set up the relation registry and fixed relationship UUIDs together? - yes"

This builds on docs/plans/2026-11-30-entity-jsonld.md (permanent entity UUIDs). Data and build only. The page keeps reading graph.json; edges gain two fields.

## What exists today

- 61 relation types, each a free string in the source files or in `scripts/build_graph.py`. Seven of them are ad-hoc wording variants of two types, such as "exempt solicitation support (pre-proxy press release)".
- The labels have no definitions, no parents and no domain or range. The JSON-LD namespace `vocab#` doesn't resolve.
- Relationship ids are content hashes, so they change whenever a relationship is corrected.
- Several subject, relation and object triples occur more than once, for example 12 "lead filer" pairs. Telling them apart needs a further field.

## What changes

### 1. `data/relations.json`, the relation registry (hand-kept)

Each relation has a permanent `key`, which never changes, and these fields:
- `label`: the wording shown on the site. It can be reworded freely.
- `aliases`: the strings the source data uses today. The build maps them to the key, so source files don't need editing.
- `definition`: one plain sentence.
- `parents`: the keys of broader relations, as `rdfs:subPropertyOf`. Abstract parents carry no edges of their own.
- `domain` and `range`: the entity types allowed at each end, as recorded today.
- `maps_to`: an external term, where one exists. Each mapping says whether it is `equivalent`, `broader` or `inverse`.
- `class`: the class of its relationship node.
- `stakeholder`: true if the relation is allowed in stakeholders.json.
- `basis`: present when the link is the site's own (for example "addresses the same issue as").

The parent hierarchy, at the top level:
- **took part in a proposal**
  - filed: lead filer, co-filer, filed (named in proxy), filing representative, coordinated
  - supported (a proposal)
  - made the case: exempt solicitation, exempt solicitation for, exempt solicitation against, exempt solicitation support
- **coalition activity at a company**: lists a member filing at, made the case at, announced member filings at, focus company of
- **engaged with**: engaged directly, wrote to, joined an investor letter to, sought engagement
- **took a position on**: publicly supported, published a critique of, submitted comments on, signed
- **research tie**: evaluated, announced a partnership with
- **AI value chain tie**:
  - equity stake (also under **has a financial stake in**)
  - cloud/compute provider, chip supplier, supplies chips, distributes models, distribution partner
  - revenue share/commercial agreement, parent company, board seat or observer
  - manufactures for, leases capacity to, provides compute to, supplies power to
- **has a financial stake in**: holds shares in, equity stake
- **membership**:
  - member of (equivalent to `org:memberOf`)
  - part of (equivalent to `org:subOrganizationOf`)
  - coalition role
- **professional tie**:
  - works at (equivalent to `schema:worksFor`)
  - colleague (equivalent to `schema:colleague`)
  - co-authored, co-presented
- **collaborated with**: co-filed with
- **influenced** (event to event): led to, responded to, cited by, enables, restricts. The external mapping is the inverse of `prov:wasInfluencedBy`.
- **authored**: published, issued
- **acted in**
- **proposal at**
- **addresses the same issue as**: the site's own topical link, marked with `basis`.

The build maps every edge type to a key through `aliases`. An edge with an unknown type stops the build. The seven wording variants map to their base relation, and the original wording is kept in the edge's `note`. The build's list of stakeholder relations is read from the registry.

### 2. The published vocabulary: `data/vocab.jsonld`

The build generates it from the registry.

- **Namespace.** The site's namespace becomes `…/data/vocab.jsonld#`, so every term resolves to its definition.
- **Each relation** is published as an `owl:ObjectProperty`, with:
  - `rdfs:label` and `skos:definition`;
  - `rdfs:subPropertyOf`, pointing to its parents and to any broader external term;
  - `owl:equivalentProperty` or `owl:inverseOf` for its external mapping;
  - `rdfs:domain` and `rdfs:range`.
- **Each site class** is an `owl:Class` with `rdfs:subClassOf`. The site classes are ShareholderProposal, PolicyEvent, Response and Relationship, and the relationship-node classes such as Filing, Holding, Engagement, PositionStatement, Membership and ValueChainTie.
- **The namespace change** alters every `vocab:` IRI once. Nothing outside the site uses them yet.

### 3. Relationships as first-class nodes with permanent UUIDs (`data/relationship_ids.json`)

**Identity.** A relationship's identity key is: subject UUID, relation key, object UUID, plus a distinguishing value only when the same three repeat. That value is the first of date, as_of, year, proposal_ids or source_url that differs. A relationship keeps its UUID through corrections to its quote, note, source or label.

**Assignment.**
- A new key gets a random UUID.
- A relationship that disappears is retired automatically: its UUID is kept and never reused. Relationships change often, for example quarterly holdings, so the build doesn't stop for them as it does for entities.
- The same key reappearing gets its old UUID back.

**Files.** Each relationship gets its own file, `data/relationships/<uuid>.jsonld`. Its `@type` is the relation's class (for example `vocab:Filing`), and it carries:
- `vocab:subject`, `vocab:object` and `vocab:relation`;
- `prov:wasDerivedFrom`;
- its quote, date, basis, review status, and fields such as revenue_share or steps.

**Entity files.**
- Each entity file carries the plain shortcut statements, for example `"memberOf": [entity @id, …]`, so simple queries work without unpacking the relationship nodes. This is the W3C ORG pattern of `org:memberOf` plus `org:Membership`.
- It also lists `relationships`: the `@id`s of every relationship node it takes part in.
- It no longer embeds a copy of each relationship.

**graph.json.** Edges gain `relation` (the key) and `rel_uuid`, so the page can link a line to its relationship.

### 4. Checks (scripts/test_entity_jsonld.py, extended)

The test checks that:
- every edge has a registry relation and a relationship UUID, and no two edges share a UUID;
- no relationship UUID in the published registry has been lost;
- every relationship file's ends resolve to entity files;
- every relation and class used is defined in vocab.jsonld;
- every parent exists, and the hierarchy has no cycles;
- a retired relationship that comes back gets its old UUID (tested on a scratch copy).

## Not in this round

- Outside identifiers (Wikidata, LEI, CIK).
- SHACL shapes, which need an RDF library that couldn't be installed here.
- Typed quantities (QUDT).
- Changing source files to use relation keys directly. The aliases cover that for now.

## Revision 1 (after the plan review: semantic web design, 66 REVISE)

These replace the matching parts of sections 1 to 3.

1. **Directions are fixed in the hierarchy.**
   - "focus company of" (company → coalition) is the inverse of an abstract "has focus company" (coalition → company). Only the abstract inverse sits under coalition activity.
   - "responded to" (response → policy) sits under an abstract "was influenced by", a sub-property of `prov:wasInfluencedBy`. "led to", "cited by", "enables" and "restricts" stay under "influenced", which is the inverse of `prov:wasInfluencedBy`.
   - "part of" is a sub-property of `org:subOrganizationOf` and is not under membership. "parent company" is a sub-property of `org:hasSubOrganization` as well as an AI value chain tie.
   - "supported by" and "coordinated by" run investor → proposal. They get the keys `supported` and `coordinated`, and their published labels read "supported" and "coordinated", so the label matches the triple. In graph.json, `type` keeps the source wording, so the page's styles don't break. Edges gain `relation` (the key) and `relation_label`.
   - "signed" stays under "took a position on". Its definition says it records signing a commitment or statement.
2. **Domain and range** use `schema:domainIncludes` and `schema:rangeIncludes`, so several allowed types mean "any of these". `rdfs:domain` is not used.
3. **Identity is fixed and never depends on other edges.**
   - The key is always: subject UUID, relation key, object UUID, and a normalised date (date, else as_of, else year, else empty).
   - Edges that share a key are the same fact from several sources. They form one relationship node that lists every source and quote, and the build reports how many such merges it made.
   - A dated fact is its own relationship: each quarter's holding is a separate node. Correcting a date therefore makes a new relationship and retires the old one; correcting a quote, note or source keeps the UUID.
   - Auto-revive is only by the full key, which means the same fact on the same date.
4. **Vocabulary.**
   - External terms use `rdfs:subPropertyOf` (for example member of under `org:memberOf`, works at under `schema:worksFor`), never `owl:equivalentProperty` to schema.org.
   - colleague, co-filed with, co-authored and co-presented are declared `owl:SymmetricProperty`.
   - "chip supplier" and "supplies chips" share one key (`supplies-chips`); "cloud/compute provider" and "provides compute to" share one key (`provides-compute-to`). Both are aliases, so the source data is unchanged.
   - Entities link to their relationship nodes through a property per relationship class (for example `vocab:hasMembership`, a sub-property of `org:hasMembership`; `vocab:hasFiling`), all under `vocab:qualifiedRelationship`. This replaces a generic list.
   - The relationship node keeps `vocab:subject`, `vocab:object` and `vocab:relation`. The vocabulary notes `rdf:reifies` (RDF 1.2) as the future mapping.
5. **Namespace and dumps.**
   - Terms use hash IRIs under `…/data/vocab/#`, served by a generated `data/vocab/index.html` (human-readable) and `data/vocab/vocab.jsonld`. This avoids tying terms to a single file format.
   - A permanent w3id.org namespace needs a public pull request to the w3id registry. That is the owner's decision, and it is listed below.
   - A bulk dump, `data/graph.jsonld` (one `@graph` with every entity and relationship), is published, so users don't need to crawl about 3,600 files.

Owner decision, not made here: register a w3id.org namespace and move entity and vocabulary IRIs to it before anyone outside links to them.

## After the result review (semantic web design, 81 PASS)

Fixed:
- **Membership direction.** Each relationship node now has one link from its subject (`has<Class>`; `hasMembership` is under `org:hasMembership`) and a separate link from its object (`objectOf<Class>`). A coalition is therefore no longer stated to be a member of its own membership records. `vocab:Membership` is a subclass of `org:Membership`.
- **Company class.** Companies have their own class, `vocab:Company` (under `cids:Organization` and `schema:Corporation`), so the vocabulary's domain and range lists are specific.
- **Symmetric relations.** These (colleague, co-authored, co-presented, co-filed with) sort their two ends in the identity key, so the same fact recorded in either direction is one relationship.
- **Typed dates.** Relationship dates are typed `xsd:date`, `xsd:gYearMonth` or `xsd:gYear`.
- **Registry guard.** `relations.load` refuses to drop a relation key that relationship UUIDs are built on.
- **Registry reset.** The relationship registry was regenerated once before publication, because the symmetric fix changed 77 identities and none had been published.

Left for later:
- **Separate addresses.** Separate each thing's address from its file's address (for example `#id`), and type `proposals`/`proposalIds` as IRIs. Both are best done with the w3id move.
- **Formats and validation.** An N-Quads or Turtle dump, and SHACL shapes. Both need an RDF library, which could not be installed here.
