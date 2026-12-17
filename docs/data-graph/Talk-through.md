---
title: "Talk-through"
date: 2026-12-17
tags: [start]
---

# Talk-through

Five steps, about five minutes. Each step names what to show and what to say.

**Easiest way to present:** [How the data works](https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/how-the-data-works.html), one page that tells this same story step by step with the real data. Press Next, or the right arrow key.

## 1. Where the data comes from · open [🗺️ 1 From source to graph](%F0%9F%97%BA%EF%B8%8F%201%20From%20source%20to%20graph.canvas)

> "Read it left to right. I start from original documents: scripts check SEC filings every week, and people, laws and company ties are read by hand. Facts are sorted into files by subject. Each thing gets one type and one permanent ID. Then the facts connect those things, and that makes the graph."

## 2. The ontology · open [🗺️ 2 Ontology map](%F0%9F%97%BA%EF%B8%8F%202%20Ontology%20map.canvas)

> "An ontology is the agreed list of what things exist and how they can relate. Here that is 11 kinds of thing and 77 defined relations. Read any arrow as a sentence: *investor, holds shares in, company*."

## 3. All the data · press Cmd+G

*Needs the vault built with `--records`; the copy in the repository draws only this guide.*

> "This is the actual data. Each small dot is one record: a company, an investor, a person, a proposal, a law. Colour is the kind of thing. The large named dots are the ontology: the kinds of thing, and the families of relation that join them. The picture is drawn from text files, which is what an AI agent reads."

The [🔑 Key](%F0%9F%94%91%20Key.md) explains every dot and line.

Hover over a dot to light up what it touches. Click it to open its record. 84 of 1,359 records have no relationship on file yet, so they are tied only to their type.

## 4. One record · open [Trillium Asset Management](https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/data/entities/33070032-a751-4ae3-aded-5c7fd1163a0f.jsonld)

> "Here is Trillium. Each line is a fact: the relation, what it points to, the source document, and the JSON file for that one fact. The record itself is at the bottom, the way a computer reads it."

Simpler picture of the same record: [🗺️ 3 Trillium example](%F0%9F%97%BA%EF%B8%8F%203%20Trillium%20example.canvas).

## 5. Why build it this way · open [⚪ Why relationships help](7%20Ideas/%E2%9A%AA%20Why%20relationships%20help.md)

> "I can ask who filed at Microsoft, holds the stock and belongs to ICCR. No single filing answers that. The graph does, because it follows the relationships. And an AI agent can follow the same links and cite the source of each fact."

More on agents: [⚪ How an agent reads it](7%20Ideas/%E2%9A%AA%20How%20an%20agent%20reads%20it.md).

## If they ask

- **Is it scraped?** Partly. Scripts check SEC filings weekly. Most other facts were read and entered by hand, with their source.
- **Is there a database?** No. The data is files under version control, so every change is dated and can be traced.
- **How current is it?** SEC vote results and new filings are checked weekly. Holdings, people and lab ties are reviewed on slower cycles.
- **What is missing?** Direct dialogue is only here when an investor publishes it, and fund votes cover 13 fund families.
- **Does it recommend votes?** No. It records what happened.

Back to [Start here](Start%20here.md).
