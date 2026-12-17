# Similar past proposals, in Plan an engagement

Status: for the owner's approval. Nothing is built.

Owner, 2026-12-17: "let someone describe an ask in their own words and see (1) the most similar past proposals, by meaning, and (2) the recorded connections from those proposals: who filed, who co-filed, what happened." On the method: "do what ever for search is more effective".

This round adds structure and wording. It adds no colours or type sizes.

## Method chosen: search by meaning, with keywords as the fallback

Search by meaning uses embeddings: a small language model turns each text into a list of numbers, and close numbers mean close meaning. Test results: docs/reviews/2026-12-17 similar proposals phase 1 test.md.

| A right proposal in the top 5 | Everyday wording (34) | Professional wording (12, not owner-approved) |
|---|---|---|
| Keywords | 1 | 12 |
| By meaning | 26 | 12 |
| Both merged | 22 | 12 |

Merging was worse than meaning alone, so the two are never mixed. Keywords work at once and stay the fallback. Meaning replaces them once the visitor has chosen to download the model.

## What exists today

- Step 3 of the form picks a risk, then an ask from a list (planner.js:651-653). There is no way to describe an ask in your own words.
- `trackRecord` (planner.js:211) lists proposals with the chosen `ask_id`, and marks filers critical of ESG from `idx.critical` (planner.js:59).
- `matesData` (planner.js:540) lists who might be interested in the chosen ask, shown under the coalition step (planner-docs.js:122). The new feature links there and does not repeat it.
- graph.json holds 103 lead-filer, 133 co-filer and 79 exempt-solicitation edges, each with a source link. Its 151 co-filed-with edges have none, because they are worked out from shared filings. They are not shown; the co-filers are already listed.
- The build copies only `data/` and files named in index.html (scripts/build.mjs:42-44).

## What the visitor sees

1. Under the form, a closed section: **"Or describe your ask in your own words"**. Opening it shows a labelled text box (300 characters), a **Find similar proposals** button, and the line "Your words stay in your browser. They are not sent or saved."
2. Pressing the button ranks by keywords. Below the results: **"Search by meaning instead"**, with "Finds proposals that use different words. Downloads about 39 MB once, then runs in your browser." Nothing is fetched until it is pressed. Progress is shown and announced, with a Cancel button.
3. Results are headed **"Similar wording or topic, matched by computer"**. Up to 5, each with company, year, title, summary, outcome, support if voted, and source link.
4. Under each, **"On record"**: lead filer, co-filers, exempt solicitations and what happened, each with its own source link. A filer critical of ESG is marked in the planner's existing words.
5. **"Plan with this ask"** on each result sets the risk and ask in the form above, which opens the existing record and coalition step. It is left off the 3 proposals with no `ask_id`.

**When nothing fits.** The model always returns a nearest proposal, so a cutoff decides:

| Best match by meaning | Shown |
|---|---|
| 0.40 or more | The matches |
| 0.25 to 0.40 | "No close match in this dataset." Then, under "Nearest on record, may not fit", up to 5 |
| Under 0.25 | "No close match in this dataset." Nothing else |

On the test asks, 0.40 was wrong for 2 of the 16 with no match. It calls only 7 of the 34 everyday asks a close match, so the middle row matters: at 0.25, 25 of 34 have a right proposal on screen. Both cutoffs were chosen on these same asks, so expect somewhat worse. Keyword matches need at least two of the visitor's words, or their only word. The score is never shown, as a number or a bar.

**Odd records.** Four proposals have no filer edge in the graph. Three show the `proponent` text with the proxy link. The fourth, `googl-2025-15(floor)`, shows "The filing does not name the filer."

## How it works

- **`similar.js`** (new, about 150 lines): the section, keyword ranking, results. Loaded with the planner.
- **`similar-model.js`** (new, about 60 lines): loads the model and turns text into numbers. Fetched only when the visitor asks.
- **`vendor/minilm/`** (new): the model and the software that runs it, pinned by SHA-256 in `vendor/minilm/README.md`. Served from this site, so no other company learns who used it.
  - Xenova/all-MiniLM-L6-v2, 8-bit, revision 751bff37, Apache 2.0: 23.7 MB with its word list
  - @huggingface/transformers 4.3.2, Apache 2.0, and onnxruntime-web (the version it pins), MIT: 14.8 MB
- **`scripts/build_similar.mjs`** (new): opens the same vendored files in Chrome through Playwright, which the repo already has, and writes **`data/similar.json`**: model name, revision, and per proposal its numbers and a hash of its text. About 60 KB, fetched only with the model.
- **When proposals change:** the hash shows which numbers are out of date. The page works those out itself on load, at under 50 milliseconds each, so the weekly refresh cannot leave wrong matches. The build prints a warning naming them, and the script is run in the next session.
- **`scripts/build.mjs`** copies `vendor/`, and adds the version to its addresses.
- **Nothing is written to graph.json**, and no similarity is drawn as a connection.
- **Phones:** same choice, same size shown. If loading fails, or takes over 60 seconds with no progress, the keyword results stay and a line says so.

## Cost

- The repo grows by about 39 MB once (it is 54 MB now), and again each time the model is replaced.
- First visits to the site download nothing extra beyond `similar.js`.
- A new dependency that must be updated by hand. Recorded in ADR 0003, under rule 35.

## Tasks, in order

| # | Task | Files | Check |
|---|---|---|---|
| 1 | ADR 0003: why a vendored model, what was turned down | docs/adr/0003-search-by-meaning.md | Read by the security reviewer |
| 2 | Vendor the files with hashes; copy them in the build | vendor/minilm/, scripts/build.mjs, biome.json | Build fails if a hash is wrong |
| 3 | Script and data | scripts/build_similar.mjs, data/similar.json | 79 rows; a second run changes nothing |
| 4 | Tests first, failing | tests/similar.spec.js | See below |
| 5 | Keyword search, results, connections | similar.js, planner.js (a place for it and a setter for the ask), index.html, styles.css | Tests 1 to 6 |
| 6 | Search by meaning | similar-model.js, similar.js | Tests 7 to 11 |
| 7 | Before and after screenshots, result review, DESIGN.md, SOURCES.md, STATE.md | docs/ | Owner looks |

`styles.css` reuses `.pl-card`, `.pl-votes`, `.fact-d`, `.ticker` and `.tool`.

## Tests

1. Opening the planner fetches nothing from `vendor/` or `data/similar.json`.
2. A keyword search returns the water proposals for "water use at data centers".
3. Every result shows its source link, and every connection its own.
4. A proposal from a filer critical of ESG carries the mark.
5. Gibberish gives "No close match in this dataset."
6. No percentage appears on a result except recorded support.
7. The size is on screen before the download starts.
8. **The visitor's text never leaves:** type a unique phrase, run both searches, and check that no request address, header or body contains it, that no request goes to another host, and that browser storage does not hold it.
9. With `vendor/` blocked, the keyword results stay and the message shows.
10. The approved asks, run through the real page: at least 25 of 34 have a right proposal on screen.
11. A proposal whose text hash is wrong still ranks correctly.

Plus the existing layout, keyboard and contrast checks at 1440 and 390 px, light and dark.

## Not doing

Graph database, paid service, API key, Supabase change, AI-written answers, saving searches, or telling anyone whom to partner with or how to vote. Nothing is merged to `main` or published without the owner's yes.

## Not known yet

- Speed and memory on a real phone. On a Mac slowed 6 times: 0.9 seconds to start and 41 milliseconds for a typical ask, after the download.
- Whether GitHub Pages compresses the 14 MB engine file. If it does, the download is about 27 MB, and the figure shown will be corrected.
