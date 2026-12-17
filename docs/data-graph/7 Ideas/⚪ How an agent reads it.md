---
title: "How an agent reads it"
date: 2026-12-16
tags: [idea]
---

# ⚪ How an agent reads it

> [!info] In one sentence
> An AI agent does not need to interpret the charts: it reads each fact as *subject, relation, object, source*.

The fact "Trillium led the filing of this proposal", as published:

```json
{
  "@type": [
    "vocab:Filing",
    "vocab:Relationship"
  ],
  "relation": "vocab:leadFiler",
  "relationLabel": "lead filer",
  "subject": "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/33070032-a751-4ae3-aded-5c7fd1163a0f.jsonld",
  "object": "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/6c03a637-0c28-48b7-ae2a-1f2091fae8d9.jsonld",
  "evidence": [
    {
      "@type": "vocab:Evidence",
      "source": "https://www.sec.gov/Archives/edgar/data/789019/000119312526427849/d61756ddef14a1.pdf"
    }
  ]
}
```

1. **Look up the IDs.** `subject` and `object` are web addresses; each opens that node's own record.
2. **Look up the meaning.** `relation` points to a definition, so "lead filer" is not left to guesswork.
3. **Follow the next edge** from either end.
4. **Cite the evidence.** The primary document is inside the fact.

**Try it:** [this fact](https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/relationships/072dc977-d174-4998-add4-16952104c65a.jsonld) · [the whole graph](https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/graph.jsonld) · [the definitions](https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/vocab/)

**What it does not have:** a live query service. An agent downloads the files and follows the links itself.

**Standards reused:** schema.org, W3C Organization, W3C PROV (where facts came from) and the Common Impact Data Standard.

**Relations are defined in:** [🟣 Filing](../4%20Relation%20families/%F0%9F%9F%A3%20Filing.md), [🟣 Engagement](../4%20Relation%20families/%F0%9F%9F%A3%20Engagement.md), [🟣 Ownership](../4%20Relation%20families/%F0%9F%9F%A3%20Ownership.md) and the other families.
