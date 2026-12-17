# Similar past proposals: plan reviews, round 1

2026-12-17, of docs/plans/2026-12-17-similar-proposals.md as first written. Each return is word for word.

## ux-content

REVIEWER: UX / content SCORE: 70 VERDICT: REVISE

TOP FAILURES (all design; nothing is built)

1. **The first answer is the method that fails the invitation.** The section says "in your own words" (plan:31), but the button ranks by keywords (plan:32), which found a right proposal for 1 of 34 everyday asks, against 26 by meaning (plan:15-16). Keyword search also returned something for 8 of 10 asks with no match, before the two-word rule (phase 1 test:12). The better search is offered only below those results. If keywords find nothing, the visitor reads "No close match in this dataset." (plan:88), which is often untrue, and may leave.

2. **"Plan with this ask" can appear to do nothing.** The plan says it "opens the existing record and coalition step" (plan:35). That needs a company as well as an ask (planner.js:401-403, 489), and the planner opens blank (DESIGN.md:396). Without a company, only two dropdowns above the results change. The plan has no message, focus move or company step for this, and no test covers the button (plan:84-94).

3. **Most right answers sit under "No close match".** Only 7 of 34 everyday asks reach the close-match row, while 25 have a right proposal on screen (plan:45). So at least 18 show a right proposal under "No close match in this dataset." and "Nearest on record, may not fit" (plan:42). The two lines pull against each other.

TOP IMPROVEMENTS

1. Show both choices beside the text box before the first search, with the 39 MB size. Keep the download opt-in. When keywords find nothing, say "No proposal uses these words", with the meaning search directly beneath. Keep the owner's "No close match" line for the meaning search.
2. With no company set, have the button fill the ask, move focus to Company and say "Ask added. Choose a company to see the record." Add a test for both cases.
3. Keep the owner's line in the middle row, but follow it with one plain heading, such as "These may be related". Show outcome and lead filer on each result and fold the rest of "On record": `amzn-2026-responsible-ai-sales` alone has 29 filer and exempt-solicitation links in graph.json.

OUT-OF-FIELD NOTES

- Data accuracy: both cutoffs were chosen on the asks they are scored on (plan:45); held-out results were weaker (phase 1 test:23).
- Performance: 39 MB takes about 31 seconds at 10 megabits a second (my arithmetic).
- Accessibility: the plan announces download progress (plan:32) but doesn't say whether results are announced or where focus goes.

CONTENT RULES: PASS (proposed wording checked against PRODUCT.md "Never claim": no advice, vote recommendation, endorsement or displayed score; sources are linked)

## accessibility

REVIEWER: Accessibility SCORE: 72 VERDICT: REVISE

All failures are in the plan ("the design is wrong"); nothing is built. Measured: the reused colours pass. Soft text is 5.33:1, `.tool` text 14.73:1, links 8.07:1, control edge 3.45:1.

TOP FAILURES
1. **"Plan with this ask" can appear to do nothing.** The plan (What the visitor sees, 5) says it opens the record and coalition step. `draw` renders these only when a company is also chosen (planner.js:401-403), and returns before updating `#pl-status` (the `!ready` return). With no company, the selects above change with no focus move or message (WCAG 4.1.3). With a company, plain `sync()` leaves focus on the result; only `sync(true)` moves it.
2. **Search outcomes have no specified status message.** Only download progress is "shown and announced". Nothing covers result counts, "No close match", the keyword-to-meaning replacement, cancellation or the failure line (4.1.3). Nor does the plan say where focus goes when the "Search by meaning instead" or Cancel button disappears.
3. **The safety net cited does not exist.** The plan relies on "existing layout, keyboard and contrast checks". A search of `tests/` and `scripts/` found no contrast or axe check. Lighthouse loads only `/index.html` (scripts/lighthouse.mjs:12), so it never opens these results. None of the 11 new tests covers keyboard, focus or announcements.

TOP IMPROVEMENTS
1. Specify one persistent `role="status"` line, present before the search: "5 similar proposals, matched by wording", "Now matched by meaning", "No close match", "Download cancelled", "Download failed; keyword results kept". Announce progress at coarse steps (such as every 25%), not every update. Keep focus on a surviving control or the results heading.
2. For "Plan with this ask": with a company, call `sync(true)`. Without one, focus the company search and say "Ask set. Choose a company to see the record." Include the proposal title in each button's accessible name.
3. Specify the semantics: native `<details>`; a visible `<label>`; the privacy line and 300-character limit tied by `aria-describedby`; a heading per result; lists for connections. Give source links distinct names ("proxy, Alphabet 2025 (opens in a new tab)"), since planner.js:9 outputs only "[source]". Style the textarea: `.net-controls` covers only `input` and `select` (styles.css:187). Add tests for keyboard-only use, focus, announcements and 390 px overflow with results open.

OUT-OF-FIELD NOTES
- A 39 MB download on mobile data deserves a phone test before release.
- Keyword fallback found 1 of 34 everyday asks, so most first searches may look empty.
- The 60-second stall limit leaves a long wait; Cancel must stay visible.

CONTENT RULES: PASS (plan wording only: computer matching is labelled, scores are hidden, sources are required, and no vote or partner advice is given)

## performance-seo

REVIEWER: Performance / SEO SCORE: 76 VERDICT: REVISE

The design is sound: nothing heavy is fetched until asked. The failures are plan gaps; nothing is built yet.

TOP FAILURES
1. **"Downloads once" is false as planned.** Line 73 "adds the version to its addresses". The existing version is a hash of every script and data file (scripts/build.mjs:47-50), so any data refresh or script edit changes it. Measured in Chrome with a persistent profile: first load 38.6 MB, repeat 0.0 MB, changed address 38.6 MB again. The library's own cache didn't help.
2. **No worker, so the page freezes.** The plan names none. Longest main-thread block at 6x CPU slowdown: 712 ms on load, 139 ms for a short ask, 180 ms for 300 characters (idle: 5 ms). Progress and Cancel can't respond during those blocks.
3. **Memory is unmeasured and unmanaged.** The page's process went from 111 MB to 410-453 MB and stayed there while the model was loaded. The plan lists phone memory as unknown (line 130) but has no release step or phone check before shipping. Its only failure handling is a load error or a 60-second stall (line 75). Whether a real phone closes the tab is unverified.

TOP IMPROVEMENTS
1. Put the pinned revision or SHA-256 in the vendor path (`vendor/minilm/<hash>/`), outside the site-wide version. Test that a data-only rebuild leaves those addresses unchanged and a repeat visit downloads 0 MB.
2. Run the model in a Web Worker. End it on Cancel, and when the section closes or sits idle. Add a main-thread block limit to the tests, and try one real iPhone and one mid-range Android before publishing.
3. Correct two figures:
   - **Size:** say about 27 MB. GitHub Pages served another project's .wasm gzipped (webassembly.github.io/wabt, 2026-12-17), and the engine gzips from 14.26 to 3.68 MB. This assumes the model file is sent uncompressed; confirm after deploy.
   - **Stale rows:** "under 50 milliseconds each" (line 72) holds only on a fast machine. Proposal texts averaged 168 ms at 6x slowdown, 249 ms at worst; all 79 took 13.3 s. Cap how many the page recomputes.

OUT-OF-FIELD NOTES
- Build: copy only the runtime files; the onnxruntime-web `dist` folder alone is about 140 MB.
- Tests: the 60-second stall rule and Cancel have no test in the list.
- SEO: no effect found; the feature adds no page, and results appear only on request.

CONTENT RULES: PASS (the "39 MB once" wording is inaccurate, covered above, but breaks no "Never claim" rule)

Limits: measured in desktop Chrome with CPU slowdown, not on a phone. Lighthouse not run, as instructed. My scripts are in /private/tmp/claude-503/s/056515472974/scratchpad/vec/perfrev; no repo file changed.

## security-simplicity

REVIEWER: Security / simplicity SCORE: 76 VERDICT: REVISE

The design is right: self-hosted, opt-in, no keys, keywords as fallback. All failures are gaps in the plan; nothing is built.

TOP FAILURES
1. **"No other company learns who used it" (plan:53) is not the library's default.** transformers.web.js:132-135 sets `allowRemoteModels: true`, host huggingface.co, and local models off in browsers. Lines 8735-8744 fetch the engine from cdn.jsdelivr.net unless `wasmPaths` is set. A missing local file falls through to the remote host (7546-7562). The phase 1 page overrode all this (run3/page.html); the plan never lists those settings. Test 9 blocks `vendor/`, the case that would trigger the fallback, but doesn't check for outside requests.
2. **Test 8 can't work as written.** "No request goes to another host" fails on any page load: index.html:277 and 314-316 load cdnjs and jsdelivr. It doesn't say how encoded text (%20, +, base64) is matched, or cover WebSockets, the page address, or the state after "Plan with this ask", which feeds a form that writes to the URL (planner.js:526). It has no proof that it can fail, which this repo does elsewhere (tests/layout-detector.spec.js:1-2).
3. **The build steps miss pieces.** build.mjs:42 copies only files named in index.html. `similar-model.js` is fetched on demand, and plan:58 adds only `vendor/`, so it may never reach `dist/`. The library also has bare imports (`onnxruntime-web/webgpu`, `onnxruntime-common`) needing an import map or bundle; the plan mentions neither. The pinned engine is a pre-release, `1.31.0-dev.20260914-8d85527a0`, which the plan doesn't disclose.

TOP IMPROVEMENTS
1. **Drop the precomputed numbers.** At the plan's own "under 50 milliseconds each", all 79 take under 4 seconds in the browser, once, after a 39 MB download. That removes `build_similar.mjs`, `similar.json`, the hashes, the build warning, the manual re-run and test 11. Time it first.
2. **Write the lockdown into the plan and ADR 0003:** remote models off, local paths for model and engine, exact file list, licences, the pre-release named, and who updates it when. Keep hashes in a file the build reads, not a README.
3. **Rewrite test 8:** record from the first keystroke; use one unbroken token; check decoded addresses, headers, bodies, WebSockets, page URL and both storages; repeat with `vendor/` blocked; add a deliberate leak that must be caught.

OUT-OF-FIELD NOTES
- AGENTS.md rule 35 says the site loads only D3; index.html:314-316 also loads GSAP and Lenis.
- Only one model was tested (phase 1 review, Method); a smaller one is untried.
- The 0.40 and 0.25 cutoffs were tuned on the test asks, as the plan admits.

CONTENT RULES: PASS (plan wording only; "They are not sent or saved" must be proven by a corrected test 8 before it ships)

## data-accuracy

REVIEWER: Data accuracy SCORE: 72 VERDICT: REVISE

TOP FAILURES (design; nothing is built)
1. **Opposing solicitations are dropped.** Plan line 26 counts 79 "exempt solicitation" edges. graph.json also has 13 "exempt solicitation against" edges, on 7 proposals: `msft-2025-9`, `msft-2026-5`, `msft-2026-6`, `googl-2025-9`, `googl-2026-11`, `amzn-2024-6`, `aapl-2024-7`. The plan never mentions them. Built as written, "On record" omits that opposition, or lists it unsigned beside supporters. The 79 edges carry no position field.
2. **Support and outcome lack their recorded basis.** Plan line 34 shows "outcome, support if voted" and never mentions `support_note`, which 62 of the 68 proposals with a support figure carry (28 cite dual- or multi-class voting). Worst case: `tsla-2025-7` is 53.61% with outcome "majority", but its record says the 8-K reports it as not approved (43.25% on Tesla's bylaw basis). ask.js:330 already handles this case; the plan doesn't.
3. **Filer gaps are misstated (plan line 50).** Three proposals have no filer edge, not four: `csco-2026-5` has a "filed (named in proxy)" edge to Azzad. `msft-2024-6` is missed: its only filer edge is co-filer Ekō, so its named individual filer would not appear.

TOP IMPROVEMENTS
1. Show solicitations for and against separately, and handle "filed (named in proxy)" (3 edges). Where no lead edge exists, show `proponent` text. Test `msft-2024-6` and `csco-2026-5`.
2. Show `support_note` with each figure, and "not approved" for `tsla-2025-7`. Test both.
3. Correct the cutoff text (line 48). Eight of 34 everyday asks reach 0.40, not 7; seven have a right proposal there. Ask 11 (migrants) would show only `amzn-2026-floor`, a wrong proposal, as a match. Also state that 12 of the 16 no-match asks still show proposals: 2 as matches, 10 as "Nearest on record".

Confirmed: the results table (1/26/22 and 12/12/12), 25 of 34 at 0.25, 2 of 16 at 0.40, edges 103/133/79/151 (the 151 without sources), 3 without `ask_id`, 79 proposals, 23.7 MB and 14.8 MB. The smaller engine (run3) gives the same 26, 25 and 7.

OUT-OF-FIELD NOTES
- Unverified: 0.9 seconds and 41 ms at 6x slowdown. No saved timing found; the cited review says 1.6 seconds and 45 ms, for the larger engine.
- The merged and fixed-cutoff figures are not in the cited phase 1 review; add them.
- `googl-2025-15(floor)` links a proxy that doesn't contain it; link the 8-K.

CONTENT RULES: FAIL (Never claim 5, plan line 34: as specified, `tsla-2025-7` could show as a majority win, which its filing contradicts). No vote advice, endorsement or completeness claims found.
