# Per-entity JSON-LD and permanent UUIDs: result review, round 1 (data engineering and linked data)

**Score: 66/100. Verdict: REVISE.**

## Top failures

1. **UUIDs could be lost or reused.**
   - A missing registry would mint new UUIDs for every entity.
   - An id changed without the script would get a new UUID; the only sign was a printed note, which the weekly bot ignores.
   - A new entity reusing a retired id or alias would silently inherit the old UUID.
2. **JSON-LD expansion would drop nested data.** The context had no `@vocab`, so 49 key paths (3,490 occurrences) would be lost, including fund votes, campaigns and steps. Vote-history items pointed at mutable site ids. Each relationship was copied into both endpoint files with no id, so the copies could not merge.
3. **The test missed the main risks.** It checked top-level keys only, did not run the real rename command, and did not compare against the published registry.

**Checked and sound:**
- **Vocabulary terms:** the five CIDS classes exist in cids.ttl. The ORG, PROV, schema.org and Dublin Core terms are used correctly.
- **Term types:** `@type: @vocab` on `relation` works, and every `source` value is an absolute URL.
- **Addresses:** `@id`s resolve once Pages publishes `data/`.
- **Churn:** output is deterministic, so the git diffs from rewriting every file stay small.

## What was done

Revision 1 of the plan addresses each failure; see its section "Revision 1". Not done: a run through a JSON-LD processor, because installing pyld was blocked here.
