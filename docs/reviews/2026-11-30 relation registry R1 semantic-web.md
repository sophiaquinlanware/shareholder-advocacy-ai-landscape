# Relation registry and relationship UUIDs: reviews (semantic web design)

- **Plan review, 66 (REVISE).** Three findings:
  - Some subproperty directions were wrong ("focus company of", "responded to", "part of").
  - Listing several `rdfs:domain` values would mean their intersection.
  - The identity key depended on which other edges existed.

  The review also asked for subproperties instead of `owl:equivalentProperty`, symmetric properties, role-specific qualified links and a stable namespace. All of these were fixed in the plan's "Revision 1".
- **Result review, 81 (PASS).** The reviewer confirmed every revision-1 fix and found no JSON-LD expansion faults. It raised four points:
  - Membership was linked from both ends with `hasMembership`. This is now fixed with `objectOf<Class>`.
  - The company domain was too broad. This is now fixed with `vocab:Company`.
  - Symmetric relations were not normalised in the identity key. This is now fixed.
  - Improvements: typed dates and a registry-key guard (both done); separating thing and document addresses with w3id, N-Quads, and SHACL (all left for later, see the plan).
