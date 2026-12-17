---
title: "Talk-through"
date: 2026-12-16
tags: [start]
---

# Talk-through

Six steps, about five minutes. Each step names what to show and what to say.

## 1. The idea · open [🗺️ 2 How a fact travels](%F0%9F%97%BA%EF%B8%8F%202%20How%20a%20fact%20travels.canvas)

> "Every fact starts in a source document, such as an SEC filing. It goes into a data file, and the files merge into one graph. People read it as pages on the site; AI agents read the same facts as linked data."

## 2. The graph · press Cmd+G

> "Each dot is a part of the system, and each colour is a group. Follow one path: the *SEC vote results* (orange) are read into *proposals.json* (blue), which describes a *Proposal* (green). *Filing* (purple) is the kind of relationship that ties a proposal to an *Investor* and a *Company*. The *Proposals* page (yellow) is where you see it."

Hover over a dot to light up only what it touches. Good ones to hover: **Investor**, **Filing**, **Trillium Asset Management**.

## 3. The ontology · open [🗺️ 1 Ontology map](%F0%9F%97%BA%EF%B8%8F%201%20Ontology%20map.canvas)

> "An ontology is the agreed list of what things exist and how they can relate. Here that is 11 kinds of thing, the nodes, and 77 defined relations, the edges. Read any arrow as a sentence: *investor, holds shares in, company*."

## 4. One investor's record · open [🗺️ 3 Trillium example](%F0%9F%97%BA%EF%B8%8F%203%20Trillium%20example.canvas)

> "Here is Trillium. The proposal comes from the proxy, the result from an 8-K, the holding from a 13F, the team from the firm's website. Separate documents, joined because they point to the same IDs."

## 5. Why relationships help · open [⚪ Why relationships help](7%20Ideas/%E2%9A%AA%20Why%20relationships%20help.md)

> "I can ask who filed at Microsoft, holds the stock and belongs to ICCR. No single filing answers that. The graph does, because it follows the relationships."

## 6. Why agents can read it · open [⚪ How an agent reads it](7%20Ideas/%E2%9A%AA%20How%20an%20agent%20reads%20it.md)

> "Each fact is a small sentence with an ID, a definition and a source. An agent can follow it and cite it, instead of guessing from a web page."

## If they ask

- **Is there a database?** No. The data is files under version control, so every change is dated and can be traced.
- **How current is it?** SEC vote results and new filings are checked weekly. Holdings, people and lab ties are reviewed on slower cycles.
- **What is missing?** Direct dialogue is only here when an investor publishes it, and fund votes cover 13 fund families.
- **Does it recommend votes?** No. It records what happened.

Back to [Start here](Start%20here.md).
