# Similar past proposals, in Plan an engagement

Status: revised once after review (docs/reviews/2026-12-17 similar proposals plan R1.md); for the owner's approval. Nothing is built.

Owner, 2026-12-17: "let someone describe an ask in their own words and see (1) the most similar past proposals, by meaning, and (2) the recorded connections from those proposals: who filed, who co-filed, what happened." On the method: "do what ever for search is more effective".

This round adds structure and wording. It adds no colours or type sizes.

## Method chosen: search by meaning, with keywords as the fallback

Search by meaning uses embeddings: a small language model turns each text into a list of numbers, and close numbers mean close meaning. Test results: docs/reviews/2026-12-17 similar proposals phase 1 test.md.

| A right proposal in the top 5 | Everyday wording (34) | Professional wording (12, not owner-approved) |
|---|---|---|
| Keywords | 1 | 12 |
| By meaning | 26 | 12 |
| Both merged | 22 | 12 |

Merging was worse than meaning alone, so the two are never mixed. Both are offered side by side, with their trade-off stated, because keywords answer at once and meaning needs a download.

## What exists today

- Step 3 of the form picks a risk, then an ask from a list (planner.js:651-653). There is no way to describe an ask in your own words.
- `trackRecord` (planner.js:211) lists proposals with the chosen `ask_id`, and marks filers critical of ESG from `idx.critical` (planner.js:59).
- `matesData` (planner.js:540) lists who might be interested in the chosen ask, shown under the coalition step (planner-docs.js:122). The new feature links there and does not repeat it.
- graph.json ties proposals to 103 lead filers, 133 co-filers, 3 filers named only in the proxy, 79 exempt solicitations (letters to other shareholders) and 13 solicitations against, each with a source link. Its 151 co-filed-with edges have none, because they are worked out from shared filings. They are not shown; the co-filers are already listed.
- The build copies only `data/` and files named in index.html (scripts/build.mjs:42-44).

## What the visitor sees

1. Under the form, a closed section: **"Or describe your ask in your own words"**. Opening it shows a labelled text box (300 characters) and the line "Your words stay in your browser. They are not sent or saved."
2. Two buttons beside each other, so the better search is offered before the first answer:
   - **Search by meaning**: "Finds proposals that use different words. Downloads up to 39 MB the first time, then runs in your browser." Nothing is fetched until it is pressed. Progress and a Cancel button show while it loads. After that it reads "Ready".
   - **Search by keywords**: "Works at once. Finds only proposals that use your words."
3. Results are headed **"Similar wording or topic, matched by computer"**. Up to 5, each with company, year, title, summary, outcome, support if voted, and source link.
4. Under each, **"On record"**, each line with its own source link: lead filer and co-filers, then what happened. Exempt solicitations are folded under a count, **for and against listed separately**, because one proposal has 29 filer and solicitation links. A filer critical of ESG is marked in the planner's existing words.
5. **"Plan with this ask"** sets the risk and ask in the form above. With a company chosen, the plan opens and focus moves to it. Without one, focus moves to Company and a message says "Ask set. Choose a company to see the record." It is left off the 3 proposals with no `ask_id`.

**When nothing fits.** The model always returns a nearest proposal, so a cutoff decides:

| Best match by meaning | Shown |
|---|---|
| 0.40 or more | The matches |
| 0.25 to 0.40 | "No close match in this dataset. These may be related, so check them." Then up to 5 |
| Under 0.25 | "No close match in this dataset." Nothing else |

How that does on the test asks, which the cutoffs were also chosen on, so expect somewhat worse:

- Of 34 everyday asks, 8 reach the top row and 7 of those include a right proposal. The eighth, on migrants, would show a wrong one. With the middle row, 25 of 34 have a right proposal on screen.
- Of 16 asks with no match, 2 wrongly reach the top row, 10 show "may be related", and 4 show nothing.

Keyword search needs at least two of the visitor's words in a proposal, or their only word. When it finds nothing it says "No proposal uses these words. Search by meaning may find one." It doesn't claim there is no close match. The score is never shown, as a number or a bar.

**Outcome and support come with their recorded basis.** 62 of the 68 support figures carry a `support_note`, such as dual-class voting, and it is shown with the figure. `tsla-2025-7` is stored as 53.61% and "majority", but Tesla's filing reports it as not approved; the result says so first, using the same test as ask.js:237.

**Odd records.** Three proposals have no filer link in the graph (`msft-2025-8`, `tsla-2025-7`, `googl-2025-15(floor)`), and `msft-2024-6` has only its co-filer. They show the `proponent` text with the proxy link. The floor proposal shows "The filing does not name the filer" and links the results filing, because the proxy does not contain it.

## How it works

- **`similar.js`** (new, about 150 lines): the section, keyword ranking, results. Loaded with the planner.
- **`similar-model.js`** (new, about 60 lines): a Web Worker, which is a separate thread, so the page doesn't freeze while the model loads or runs. It is ended on Cancel, when the section closes, and after 5 idle minutes, which frees about 300 MB of memory.
- **`vendor/minilm/751bff37/`** (new): only the files it needs, with their SHA-256 hashes in a `hashes.json` the build checks. The address names the model revision and takes no site version, so a data update doesn't make visitors download it again.
- **No outside requests.** By default the library fetches from huggingface.co and cdn.jsdelivr.net. The worker turns remote models off and sets local paths for the model, engine and imports.
  - Xenova/all-MiniLM-L6-v2, 8-bit, revision 751bff37, Apache 2.0: 23.7 MB with its word list
  - @huggingface/transformers 4.3.2, Apache 2.0, and onnxruntime-web, MIT: 14.8 MB. The library pins a pre-release engine, 1.31.0-dev.20260914; ADR 0003 records that, who updates it and when
- **`scripts/build_similar.mjs`** (new): opens the same vendored files in Chrome through Playwright, which the repo already has, and writes **`data/similar.json`**: model name, revision, and per proposal its numbers and a hash of its text. About 60 KB, fetched only with the model.
- **When proposals change:** the hash shows which numbers are out of date. The worker redoes those itself, at about 0.2 seconds each on a slow device, so the weekly refresh cannot leave wrong matches. `npm run check` names them, and fails above 20, so the next session runs the script.
- **`scripts/build.mjs`** copies `vendor/` and `similar-model.js`, which index.html does not name.
- **Nothing is written to graph.json**, and no similarity is drawn as a connection.
- **Phones:** same choice, same size shown. If loading fails, or makes no progress for 60 seconds, a line says so and keyword search runs instead.
- **Screen readers and keyboard:** one status line, present from the start, announces the number of results, "No close match", progress every 25%, cancelling and failure. Focus goes to the results heading when results arrive, and back to the button on Cancel. Each result has a heading, and each button and source link names its proposal.

## Cost

- **Memory:** about 300 MB while the model is loaded. Some phones may close the tab.
- The repo grows by about 39 MB once (it is 54 MB now), and again each time the model is replaced.
- First visits to the site download nothing extra beyond `similar.js`.
- A new dependency that must be updated by hand. Recorded in ADR 0003, under rule 35.

## Tasks, in order

| # | Task | Files | Check |
|---|---|---|---|
| 1 | ADR 0003: why a vendored model, what was turned down | docs/adr/0003-search-by-meaning.md | Result review |
| 2 | Vendor the files with hashes; copy them in the build | vendor/minilm/751bff37/, scripts/build.mjs, biome.json | Build fails if a hash is wrong |
| 3 | Script and data | scripts/build_similar.mjs, data/similar.json | 79 rows; a second run changes nothing |
| 4 | Tests first, failing | tests/similar.spec.js | See below |
| 5 | Keyword search, results, connections | similar.js, planner.js (a place for it and a setter for the ask), index.html, styles.css | Tests 1 to 8 |
| 6 | Search by meaning | similar-model.js, similar.js | Tests 9 to 15 |
| 7 | **Try it on one iPhone and one Android phone before publishing** | none | Owner's phone, with help |
| 8 | Before and after screenshots, result review, DESIGN.md, SOURCES.md, STATE.md | docs/ | Owner looks |

`styles.css` reuses `.pl-card`, `.pl-votes`, `.fact-d`, `.ticker` and `.tool`, and gives the text box the same style as the form's other fields.

## Tests

1. Opening the planner fetches nothing from `vendor/` or `data/similar.json`.
2. A keyword search returns the water proposals for "water use at data centers", and gibberish says no proposal uses these words.
3. Every result and every connection shows its own source link.
4. A proposal from a filer critical of ESG carries the mark.
5. `tsla-2025-7` says not approved; every support figure with a note shows it; no other percentage appears.
6. `msft-2026-5` lists solicitations for and against apart; `msft-2024-6` and `csco-2026-5` name their filers.
7. "Plan with this ask" works with and without a company.
8. The whole section works by keyboard alone; focus and announcements land as planned; the text box, buttons and results pass a contrast check; nothing overflows at 390 px with results open.
9. The size is on screen before the download starts.
10. **The visitor's text never leaves.** Type one unbroken made-up word, run both searches and "Plan with this ask", then look for it, plain and encoded, in every request address, header, body and socket message, the page address and both browser stores. Repeat with `vendor/` blocked. Starting the search contacts no other host. A deliberate leak must make the test fail.
11. With `vendor/` blocked, or stalled for 60 seconds, the message shows and keyword search runs. Cancel stops the download.
12. The approved asks, run through the real page: at least 25 of 34 have a right proposal on screen.
13. A proposal whose text hash is wrong still ranks correctly.
14. After a data-only rebuild, a repeat visit downloads none of the model.
15. The page is never blocked for more than 200 milliseconds while the model loads, at 6 times slowdown.

## Not doing

Graph database, paid service, API key, Supabase change, AI-written answers, saving searches, or telling anyone whom to partner with or how to vote. Nothing is merged to `main` or published without the owner's yes.

## Review

Round 1, one reviewer per field: UX and content 70, accessibility 72, data accuracy 72 (content rules: fail, over the Tesla result), performance 76, security 76. All said revise. Every top failure is answered above. Two suggestions were not taken:

- **Work out all 79 proposals' numbers in the browser**, instead of saving them. Simpler, but measured at 13 seconds on a slow device, and the owner asked for them to be made ahead of time.
- **Say 27 MB.** GitHub Pages probably compresses the engine file, which would make it 27. The page says "up to 39 MB" until that is confirmed on the live site.

## Not known yet

- Speed and memory on a real phone (task 7). On a Mac slowed 6 times, after the download: about 1 second to start, then about 41 milliseconds for a typical ask.
- How well it does on real visitors' wording. The test asks and right answers were drafted by Claude.
