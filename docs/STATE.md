# Shareholder Advocacy AI Landscape — current state

Rewritten in place, never appended. Hard cap 200 lines. Last updated 2026-12-09 (Trillium meeting feedback: proposal status evidence, compliance notes, Nvidia amounts).

## Sessions and branches (read this first)

**The live site is `main`**, published to https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/ on every push (`PAGES_ENABLED` = `"true"`, ADR 0001). Anything not on `main` is not on the site.

| Session | Owns | Branch | State |
|---|---|---|---|
| Data / backend ("Account linking") | `data/*.json`, `scripts/`, `SOURCES.md`, `.github/workflows/`, `.github/ISSUE_TEMPLATE/`, `planner.js`, `planner-tools.js`, `sim.js`, `campaigns.js`, `freshness.js`, `board.js` | none known | On `main`: 60 companies; rights maps for 29 US companies; 79 AI proposals; fund votes 414 rows; causality.json 195 events with `region` and optional `status`/`source_kind`; coverage.json 107 rows; 319 organizations, 413 people (156 added 2026-11-26 from employer pages, conference agendas, coalition webinars and exempt solicitations; review 88 PASS); 13F holdings from the current 13F filers plus NBIM, now including BlackRock (new CIK 2012383 since its 2024 reorganisation), State Street (93751) and Vanguard (its two 2026 advisers, CIKs 2100121 and 2100119, added together via `ALSO_FILES_AS`); every 13F position carries `ownership_pct` = shares over shares outstanding from the company's 10-K/10-Q cover (`shares_outstanding` in holdings.json; dual-class companies read from the XBRL instance); 4 filers marked `not_current`; Green Century, Wespath, Friends Fiduciary, Clean Yield, Newground, Mercy, T. Rowe Price and JPMorgan are not found by the name search; pass-through voting by family. `graph.json` proposals merged from proposals.json carry `sec_id` (their proposals.json id). Planner walk-through fixes merged (a096592): filings from filers critical of ESG are marked and left out of support figures, non-US companies show their shareholder route, past deadlines no longer count as open. Grid support numbers leave them out too; `asks.json` asks carry `short_label` (shown on phones). |
| UI ("Shareholder advocacy AI landscape UI") | page files: `index.html`, `styles.css`, `app.js`, `graph.js`, `lenses.js`, `rules.js`, `roles.js`, `pathways.js`, `valuechain.js`, `causality.js`, `votes.js`, `scorecard.js`, `motion.js`, `motion-layer.js`, `quicksearch.js`, `DESIGN.md`, `tests/` | none open | Everything below is live. |
| Protocol setup | `AGENTS.md`, `CLAUDE.md`, checks, `docs/` structure | `docs-session-onboarding` (local) | Idle. |

**Owner's standing instructions (2026-11-25/26):** "Don't ask me any questions about publishing or next steps. Just continue until you complete the project." Then "finish everything". Merge to `main` once the check passes.

**Coordination:** both sessions append their own block at the end of `styles.css`; on a merge conflict keep both. Message the other session before editing `index.html` or `app.js` beyond your own view.

## Sections and views (8 sections, read like a book; owner, 2026-11-26)

About (cover page, the landing view) · AI value chain · Laws and rules · Company profiles · Proposals and results · Network and contacts · Deadlines and votes · Plan and test. Each ends with a "Next:" link. About explains how investor influence reaches AI, why each company is in scope (from companies.json basis_type), the reading order and the principles. Visible copy says "value-chain stage", not "tier". Note: the UI changes for About, book order, wording, value-chain fit, causal-map lanes and proposal outcome colours were committed under c8d0068, whose message names only the footer.

## Visual lab (`#lab`, added 2026-12-03, proofread 2026-12-04, owner reviewing)

A section of draft figures (lab.js, data/lab.json from scripts/build_lab.py, weekly): exploded 3D layers of oversight by Effects of AI area x year; credit spreads (FRED, ICE BofA) with 10 sourced debt and insurance events (data/lab_events.json, hand-collected); horizon chart of six FRED build-out series with binding-rule dates; Epoch AI large-scale models by country and open weights; directed chord of network ties by stakeholder kind; Big Three stake vs AI proposal support waffles. Proofread on 2026-12-04 at 1440 and 390 px: the separated terrain stays below its title, horizon labels sit above each row, chord labels are horizontal, waffle grids align, source links have no stray gap. Dark mode was not looked at separately (the screenshot tool's dark setting did not change the page). Not reviewed by agents. arXiv safety-share counts were dropped (the API rate-limited us). Candidate next data, from research: SERFF AI-exclusion filings, FINRA TRACE bond prices, 10-K lease commitments, Senate LDA lobbying, Data Center Watch, GWU AI litigation, FLI AI Safety Index.

## Trillium feedback (2026-12-09)

From the Granola meeting with Trillium. **Status evidence:** `scripts/status_evidence.py` (weekly, after sec_leads) writes `data/status_evidence.json`. For each unsettled proposal it gathers SEC full-text search hits (8-K, DEFA14A, DEF 14A, PX14A6G; needs `SEC_USER_AGENT`, so it is skipped locally without `.env`), Google News RSS hits and company-published transcripts (`data/transcript_sources.json`, empty so far). The Proposals tab shows them labelled "found automatically, not yet reviewed"; nothing changes a status. The Microsoft water test case and method are in docs/plans/2026-12-09-proposal-status-evidence.md: no water proposal was ever filed at Microsoft, and the disclosure arrived anyway. **Notes added:** an MNPI and firm-policy note on the Prediction board; a fiduciary-duty and antitrust caveat beside the planner's outreach list; "height within a lane carries no meaning" on the causal map. **Value chain:** Nvidia's ties to Microsoft, Meta, Amazon, Alphabet and Oracle carry modelled 2025 amounts (Epoch AI's share of Nvidia data center revenue), labelled "modelled estimate"; CoreWeave has no sourced figure. **Later the same day:** every value-chain circle is sized by annual revenue on one scale (`data/value_chain_sizes.json`; estimates fill pale and say so on click; in-house lab units draw dashed); Company profiles became "Look up a company" under Advocacy proposals. Transcript sources stay empty because the investor sites checked refuse automated requests. Still to do: present to the Trillium team (owner drafted the email to Andrea).

## Site-wide decisions in force

- **Look:** black and white, plain white page, **one blue #1f4e98** (tints where two blues must differ). Full-width hairlines under the header, section bar and views; the network graph is a full-width black band.
- **Type:** Schibsted Grotesk (self-hosted, preloaded, measured Arial fallback), regular weight throughout, grey uppercase tracked labels, site title "Shareholder advocacy towards responsible AI" (owner, 2026-11-26) at 34px (it is the page's largest paint; keep it still and large).
- **Names:** say which chain ("AI value chain, from chips to AI products"), never "the chain"; people are "Heads of stewardship and engagement".
- **Company roles (roles.js):** one classification everywhere.
- **Motion** (plan docs/plans/2026-11-26-motion.md, all stages live): Lenis + GSAP foundation, page headings reveal by line, count-ups, charts drawing in, row and step staggers, tab crossfade, skeletons, micro-interactions, scroll-progress bar, Cmd+K quick search, phone tables as cards. Transform and opacity only; nothing moves under reduced motion. Owner kept white, the grotesque and the visible page title over the brief's off-white, serif and hiding nav.

## Network graph (`#network`)

- **Two views:** Connections (default) and Proposals (All · Active · Past), in the URL as `graph=`; Policymaker opens on Proposals.
- **Colours by family:** investors blue, coalitions green, proposals neon yellow (#ffff1a, kept clear of the orange marks), companies pink → red → orange in value-chain order, people and policy neutral. A "Marks" key explains rings and flags on screen; direct engagements (Parnassus) list their steps.
- **Layout:** full-width black band of fixed height (`--strip-h`); graph and column headings centred on the full band (the panel floats over the right once something is chosen; before that its hint is grey text at the band's bottom right), fitted after a gentle off-screen settle; rounded-rectangle boundary aligned to column headings; plain wheel scrolls the page (pinch or Ctrl/⌘ + scroll zooms).
- **Key:** chips in rainbow order, cycling shown → highlighted → crossed off; "Show all ↺", "Your portfolio" and "Show asks not yet filed" are grey tool buttons. Resubmission mark is an orange dashed ring; marked nodes get collision room so rings never cover a small dot. Timeline slider is labelled as time ("the network as it stood at the end of <year>", Play builds it year by year).
- **Your portfolio:** load an investor's reported holdings (holdings.json) or tick companies, or paste tickers; stored in the browser only. Held companies are named and ringed white; their links and everything they connect to stay lit. A table under the graph lists each held company's frontier labs, AI proposals and upcoming ballots, who already files there, the next filing deadline and a "Plan an engagement" link. Proofread on 2026-12-04 at 1440 and 390 px: the separated terrain stays below its title, horizon labels sit above each row, chord labels are horizontal, waffle grids align, source links have no stray gap. Dark mode was not looked at separately (the screenshot tool's dark setting did not change the page). Not reviewed by agents.
- Plans: docs/plans/2026-11-26-network-views.md (plan R1 68; result R1 76, fixes applied, not re-reviewed).

## Prediction board (`#predict`, Plan and test)

Owner's request 2026-11-26; plan docs/plans/2026-11-26-prediction-board.md. People give a probability for each question's outcome; the site's base rate comes first; crowd forecasts are public on every question at all times (owner: "votes for the prediction market should always be open to the public"). 22 questions: 4 coming votes (support at or above a benchmark), 3 for the 2027 season (Jan to Jun meetings), the SEC rescission, an if/then pair on it, 12 coverage gaps (US-proxy companies with no AI proposal recorded in 2026).
- **Store:** `data/forecast-questions.json` is both store and output. A question is fixed when created; results freeze once set (`resolved_on`). `scripts/build_questions.py` only adds questions and updates results and crowd figures. Hand results (the SEC question, a vote postponed over 60 days) go in `data/forecast-resolutions.json` with `source_url` and optional `decided` (forecasts made on or after it don't count).
- **Posting:** GitHub issue form `.github/ISSUE_TEMPLATE/forecast.yml` (label `forecast`, created) → `.github/workflows/forecasts.yml` → `scripts/ingest_forecast.py` → `data/predictions.json`; the bot replies, closes and locks the issue and dispatches `refresh.yml` with `task=publish` (skips the refresh job, deploys). Free text stays on the issue, not in site data. Forecasters who declare a stake are kept but left out of the crowd and the ranking.
- **Crowd:** a group counts at 3 or more forecasters (smaller groups pooled; the pool counts at 3); headline = mean of group medians when two groups qualify, else the median of everyone. Ranking by skill against the site's base rate, at 3+ resolved.
- **Reviews:** UX/legal R1 72, R2 84 PASS; data R1 58, R2 76 (fixes applied after the last round, not re-reviewed). Tests use `tests/fixtures/forecast-questions.json`.
- **Taking part (2026-11-27):** a "How to take part" panel (1 forecast a question, 2 put a proposal on the board); "Suggest a proposal" opens `.github/ISSUE_TEMPLATE/suggest-question.yml` (label `question-suggestion`, created; not auto-added: the maintainer checks the source and adds the question to `data/forecast-curated.json`). Plan an engagement has "Put this plan on the Prediction board", prefilled with company and ask. "Your forecasts" sits at the top; your cards glow; the default view ranks most likely first (crowd, else site estimate, else your own figure).
- **Curated questions:** Microsoft absolute water withdrawal target by June 30, 2028; Parnassus named lead on Microsoft in Ceres' VWFI by June 30, 2027; the if/then pair. Green "Parnassus Investments seat" scenario figures (15%, 35%, 22% if Ceres, 12% if not), written by this site, not counted, not Parnassus's view; "Try the seat's figures as your own" copies them into the viewer's browser. Resolved by hand.
- **Posting from the site (2026-11-27):** Supabase project `prediction-board` (https://cnpcczhigpufaitjtedj.supabase.co, owner's account, signed in with GitHub; free plan). `board-live.js` loads supabase-js 2.45.4 from jsDelivr: emailed sign-in link (PKCE, no password), a display name chosen once, then forecasts and suggestions post inline on the board and in Plan an engagement, with the GitHub forms kept as an alternative. Crowd figures are computed live from site and GitHub forecasts with the build's rules. Schema and access rules: `supabase/schema.sql` (run once in the SQL editor; RLS lets each person insert only their own rows; reads are public through `forecasts_public`, which shows display names, never emails; 20 forecasts and 5 suggestions a day per person). `.github/workflows/forecasts-sync.yml` (nightly 06:15 UTC, or by hand) copies site forecasts into `data/predictions.json` (`site-<id>`, handle `site:<name>`; late forecasts dropped), rebuilds, republishes, and opens one GitHub issue per new suggestion (label `question-suggestion`). Only the publishable key is used anywhere; no secret is stored. Not yet tested with a real sign-in.
- **Tested live 2026-11-27:** a forecast posted through the GitHub form (issue #1, 40% on q-ant-rsp-external-review-2027, stake declared, a walkthrough test) was checked, recorded in data/predictions.json, answered, closed and republished by the bot in about 20 seconds; the board shows it with the posted glow. Email sign-in (Supabase) still needs a first real sign-in by a person. Queue: the simulator ignores founder voting control at Anthropic (Class F 50.1%), so its support band there runs above what outside votes can reach.
- **Earlier note, not tested live:** the workflow has not run on GitHub yet; the first real forecast will show whether the issue-form prefill, labels and bot permissions work.

## SEC leads (`scripts/sec_leads.py`, weekly in refresh.yml)

Rule 14a-8(j) notices (the SEC's list; the official record of planned exclusions since staff stopped responding on August 14, 2026) and EDGAR full-text search of PRE/DEF 14A for AI terms inside a proposal's request clause. Leads at tracked companies go straight into `data/proposals.json` (excluded from a notice, or upcoming from a proxy filed in the last 120 days), with `reviewed: false`; the proposals table and the planner label them "found automatically in the SEC record, not yet reviewed". Other leads stay in `data/sec_leads.json`. First run (2026-11-27): 15 notices, 4 at Apple, none about AI; every AI request clause found at a tracked company was already recorded; one lead outside scope (Walmart, AI and workforce, 2026). Locally the SEC needs `SSL_CERT_FILE` set to certifi's bundle (python.org builds lack certificates).

## Safety asks and labs you can file at (2026-11-26, for the MATS/Parnassus deliverable)

- **Safety asks** (Plan and test, `#asks`, `alignment.js`, `data/alignment_asks.json`): nine AI-safety practices as shareholder asks (frontier safety framework, dangerous-capability testing, independent assessment, weight security, incident reporting, whistleblowers, board oversight, investor due diligence on labs, safety spending). Each: commitments, rules requiring it (EU AI Act Art. 55 and Code of Practice, California SB 53, New York RAISE Act), nearest past proposals and votes, how SEC guidance applies ("this site's reading … not legal advice"), what filings say about financial impact, labelled example wording. No proposal asking for a safety framework or capability testing was found in EDGAR full-text search 2023 to November 2026.
- **Labs you can file at** (AI value chain, `#listed-labs`): Anthropic (ANT, listed Nov 2026) and xAI in SpaceX (SPCX): control of the vote, both filing routes (advance notice vs Rule 14a-8, with why IPO shares can't qualify for 2027), safety commitments, holders, strongest outside ties; then labs inside listed companies, then private labs.
- **Leverage data:** `scripts/build_leverage.py` → `data/lab_leverage.json` (weekly in refresh.yml): per lab, listed companies by strongest tie (from pathways.json), route, deadline, holders. The UI session will use it in Ties to each frontier lab (listed lab first; passed deadlines shown as passed).
- Review: data, content and securities wording R1 72, R2 87 PASS (`docs/reviews/2026-11-26 safety asks and listed labs R1-R2.md`).

## Plan an engagement (`#planner`)

**Public opinion (data/public_opinion.json, 2026-11-27):** 18 polls across 11 asks, each figure checked against the pollster's own page (data review R1 88 PASS); `fit_note` where a poll only partly matches the ask; `not_found` lists AI sold to oil and gas (no poll). The UI session's "Where to focus" card reads it; planner.js is the UI session's until they push.

`planner-docs.js` (UI session) adds "Evaluate the level of escalation" (seven rungs, what's on record at this company for this ask, nothing recommended) and "Draft a document and save it as a PDF" (email, board letter, coalition invitation, Rule 14a-8 proposal with a 500-word count, engagement plan; numbered sources; print layout prints the draft only). Plan docs/plans/2026-11-27-planner-escalation-docs.md. Dates use `window.DATES.long`; `planner.js` is released back to the data session.

## Lab pathways (`#pathways`)

Routes table per lab (tie, strength, rights and deadline, filers, related asks, past support), findings, labs-reached bars, gaps, value-chain map, plus **two-step routes** and **investors holding the route companies** (new this round, not separately reviewed). Plan docs/plans/2026-11-26-lab-routes.md (result R2 UX 84, data 90 PASS).

## Laws and rules (`#causality`)

195 events; filters for region, jurisdiction (narrows to the region) and legal status; status marks on every node with a key; lanes grow with their events; lane names stay pinned; month labels carry the year. Not separately reviewed.

## Figures

Every chart is screenshot-ready (title, measure, count, years, key, source), except the network: its band stays nodes-only, and a "Key" button opens the key panel. The causal map is an open, full-width workspace. The value chain draws in on scroll, and tapping a tie traces its path in orange. Loading a fund under "Your portfolio" makes that fund glow. The simulator charts (sim.js, data session) have been asked for the same frame. Plain tab names, no counts in tabs. Proofread on 2026-12-04 at 1440 and 390 px: the separated terrain stays below its title, horizon labels sit above each row, chord labels are horizontal, waffle grids align, source links have no stray gap. Dark mode was not looked at separately (the screenshot tool's dark setting did not change the page). Not reviewed by agents.

## Latest check

`npm run check` on fix/sweep-2 (2026-11-27): lint pass, build pass, Playwright 352 passed; Lighthouse phone 99/100/100/100, desktop 85/100/100/100. Desktop performance varies run to run (77 to 87 seen on the same code).

## Queue (found, not picked up)

1. **Policy coverage rows need a person's sign-off** (`reviewed: false` on all 107). China suspensions end January 2027: recheck then.
2. **Fund votes:** 125 near-miss votes to confirm; Meta 2026 Item 3 "Needs checking"; N-PX `series` is empty, so a fund's votes can't be tied across filings.
3. **Planner follow-ups (data session):** resubmission rule on a company's own past votes; dated engagement log; benchmark crosswalk needs `benchmarks.json`.
4. **Census follow-ups (data session):** 8 ICCR AI resolutions at companies outside the 60; Fidelity and Wellington leads; NBIM's Carine Smith Ihenacho leaves end of 2026.
5. **Performance:** `graph.json` is ~790 nodes / 735 KB; split or load it lazily if it grows further.
6. **Value chain:** per-tier outcomes aren't in the data; `asks_made` and `active_filers` are capped at 12.
7. **Proposals tab has no filer filter**, so the network can't link "Open its filings in Proposals".
8. **Network link contrast** (about 1.5:1); the panel and List view carry the same facts. For the owner.
9. **Playwright still runs "dark" projects** although the site has one theme; dropping them halves test time.
10. **Network "focus company of" edges** use the default line style, with no key entry.
11. **Sweep leftovers (owner or either session):** one date format site-wide; "Alphabet (Google)" in the scorecard; people `ai_focus` "no AI work found" phrasing varies; causality `jurisdiction` labels; percentage precision; the type label "anti-ESG proponent" (network.json) vs the planner's "critical of ESG" (owner to choose); site.json levers sentence "vote against the directors" sits near the no-vote-recommendation rule (owner to glance); value-chain tier names (three variants); Warner Bros. Discovery has no ticker or route; Zhipu ticker "2513" vs MiniMax "00100"; Pathways says "as of 2026Q3" while NBIM is June 30, 2026; sources that would not load for checking: it-rome-court-annuls-openai-fine, coe-ai-convention-eu-ratifies, au-guardrails-proposal, cn-rare-earth-chip-controls suspension, 3 people pages.
12. **Publishing quirk:** a deploy that fails with "No artifacts named github-pages" or "Multiple artifacts" succeeds when the whole workflow run is re-run (not only the failed job).
13. **Module audit:** built (Start and Deadlines without the filings feed; rights table only, with profile links; stage table of decision figures — median support with range and n, trend by year, commitments won, next deadlines, labs reached; stage panel figures to match; lab-ties repeats cut, gaps as a method note; fund votes lead with each family's FOR rate). Left for the data session: trim site.json findings to those that change a decision. Desktop Lighthouse performance sits near 80 and varies 68–88 run to run.
14. **Reviews owed:** Your portfolio, planner drafts and escalation, this round's motion stages 3–10, Lab pathways two-step routes and holders, and the Laws and rules filters were checked by tests and screenshots but not by review agents.
15. **Status evidence follow-ups:** engagement campaigns with no SEC event behind them (the 2026 water push at Microsoft, Amazon and Alphabet) have no record type, so the owner should decide whether to add one; transcript URLs still to list; review the hits in data/status_evidence.json.
16. **Government business ties:** the 69 government bodies connect only to the policies they issued. Contracts, grants and stakes (Pentagon AI contracts, GSA deals, CHIPS Act grants, the US stake in Intel, UK AISI testing agreements) are not recorded; needs a new tie type and a source per tie. Revenue sizes need a yearly refresh.

14. **Prediction board rework (planned 2026-11-27, waiting on the owner):** docs/plans/2026-11-27-board-rework.md, revision 1 after plan reviews (data 62, UX/legal 76). It covers conditional pairs on public events, a Frontier labs section, "The site's model" on every card with a calibration table, a reason picklist and monthly crowd snapshots. Three owner choices are open: reasons as a picklist only; counsel before publishing; keep or void the Parnassus/Ceres questions. Not built.
14e. **Coalition paths in the network (planned 2026-11-27; data built 2026-11-27):** Data is merged: 67 coalition rows in network.json `engagements` (ICCR guide listings typed "lists a member filing at", IAHR announcements "announced member filings at", support while shareholders vote "made the case at", focus lists "focus company of"); 29 "engaged directly" edges with dated steps (Parnassus plus 10 investors from their own reports); "sought engagement" (BNP→Meta) and "joined an investor letter to" (Nordea, Candriam→Alphabet); Ceres Investor Network→Ceres; Parnassus member of VWFI (2026 report p. 8) and a VWFI×MSFT row naming Parnassus; 23 more VWFI signatories (UN list, which looks out of date). Result review R1 78, R2 83 PASS. Still to do: plan Task 2 (routing rule, activity field on every edge, vote table), Task 3 in graph.js (UI session; new edge types draw plain for now). Second audit pass done 2026-11-27 (review 91 PASS): 17 more investor-reported edges (Boston Common 9, AXA IM 2, Aberdeen 3, Vancity 2, KLP 1); new relation "wrote to" (a letter from the org alone, no meeting reported). 51 investors checked; most filers publish proposals and votes only. Unread (sites blocked): Calvert, Boston Trust Walden, AP Pension; Mercy accountability reports would not load. WBA AI CIC reports read (2025 on worldbenchmarkingalliance.org; 2023 via web.archive.org): they name no investor per company, so no rows. graph.js has no style for "wrote to" yet. Original plan text:  docs/plans/2026-11-27-coalition-paths.md, revision 1 after plan reviews (data 66, UX 64). A fund routes through a coalition only where the coalition's own record names that fund for that proposal or matching topic/year, and the membership is dated before the filing. Each edge gets an activity kind (campaign, direct engagement, filing, making the case), with chips in company focus. A fund-family vote table goes in the proposal panel (9 families, unreviewed rows labelled). Owner chose all companies at once. Tasks 1 and 2 are data; task 3 (graph.js) is the UI session.
14f. **Graph carries the folded sections (2026-11-28):** after the owner split Network and Proposals into two top tabs ("make sure that all the data that was in the other sections is stored and able to be ... visually represented in both"), build_graph.py adds: `fund_votes` on proposal nodes (9 families, 408 rows, `reviewed` flag, 6 NEEDS_CHECK held back as `fund_votes_held_back`), `campaign_id` on proposals, `campaigns` and `commitments` on company nodes, top-level `coverage_by_ask` (policy coverage per ask; proposals join by `ask_id`), and the 44 value_chain_ties.json company ties as edges (layer "companies"). graph.json is 1.43 MB (was 1.17). The UI session is wiring these into the node panel and List view on both pages. Planner test at planner.spec.js:71 flaked once on phone under a full run; passed on rerun.
14g. **Stakeholder map and value-chain sizes (2026-11-28):**
- Plans: docs/plans/2026-11-28-stakeholder-map.md and docs/plans/2026-11-28-value-chain-weights-and-consumer-groups.md.
- Reviews: stakeholder map plan 66, result R1 77, R2 84 PASS. Weights plan 64, result 86 PASS.
- `data/stakeholders.json` has 40 research, advocacy and consumer organizations (graph type "organization", layer "organizations") and 27 company, lab and joint responses (resp-*).
  - It also holds 170 ties from a fixed relation list. Each tie carries a source URL, a quote, `basis` (sourced or site topical link) and `review_status` ("auto-detected, not yet reviewed").
  - The build rejects unknown relations, missing ends, duplicates and actors that aren't node ids.
  - Warm paths skip the organizations layer.
- Value chain sizes and ties:
  - `companies[].size` is set for 12 companies (each with measure, segment, source kind and year). Only the Synergy cloud trio and the TrendForce DRAM pair have peers; the rest draw hollow.
  - `value_chain_ties[].weight` gives share of supplier revenue for 5 ties (Digital Realty's top-20 table, CoreWeave 67% Microsoft). It is `revenue_share` on graph edges, because co-filing edges already use `weight`.
  - `deal` is set for 3 ties (shown as a label, never as thickness).
- Not reached: AI Now, SAG-AFTRA, WGA, ISO, U.S. PIRG (sites block automated reads). Nvidia, AMD and TSMC filings name no customers.
- graph.js drawing for sizes, revenue shares and deals is the UI session's.
14h. **Per-entity JSON-LD with permanent UUIDs (2026-11-30):**
- Owner: "have each node/enties have its own jason ld ... uuid ... so that down the line if i refename cetrain nodes the uuid remains fixed". Plan: docs/plans/2026-11-30-entity-jsonld.md.
- Every graph node has a `uuid`, held in `data/entity_ids.json`. That file only ever grows: aliases are kept, and retired entries stay.
- `data/entities/<uuid>.jsonld` holds one file per entity: 1,258 files, about 7 MB. It also holds `index.jsonld`, and the shared context is `data/context.jsonld`. Each file lists its relationships, each with its source, quote, date and review status.
- Renaming a label needs nothing. The build never changes a UUID on its own:
  - **An id disappears.** The build stops and names the command to run: `python3 scripts/rename_entity.py rename OLD NEW` (the id changed) or `... retire ID` (removed on purpose).
  - **A new node uses a former id.** The build stops too. `... revive ID` brings it back if it is the same entity.
  - **The registry file is missing.** The build stops.
  - **The weekly refresh.** It fails in these cases instead of minting new UUIDs; a person runs one command and re-runs it.
- **Relationships.** Each has a `urn:uuid` @id taken from its full content, so its two copies merge. That id is not permanent: correcting a relationship's source or date gives it a new id. Only entity UUIDs are permanent.
- **Nested keys.** The context has `@vocab`, so nested keys are never dropped.
- **Weekly refresh.** refresh.yml runs `scripts/test_entity_jsonld.py` right after build_graph. If a UUID would be lost or moved, or the build stops for a decision, that week's data commit and deploy are skipped until a person runs the named command.
- The weekly refresh commits all of data/, so the registry is saved on every run.
- Not done: JSON-LD expansion through a library (pyld could not be installed in this environment). The structural test stands in for it.
14i. **Relation registry and permanent relationship UUIDs (2026-11-30):**
- Plan: docs/plans/2026-11-30-relation-registry.md (revision 1 after a plan review: semantic web design, 66).
- **Relation registry.** `data/relations.json` is hand-kept. It holds 75 relations (13 of them abstract parents), each with:
  - a permanent key and an editable label;
  - aliases, which are the wordings used in the source data;
  - a definition and parents (rdfs:subPropertyOf);
  - an inverse where one exists;
  - domain and range (published as schema:domainIncludes/rangeIncludes);
  - mappings to ORG, schema.org and PROV, a relationship class, and the stakeholder and basis flags.

  An edge whose wording isn't in the registry stops the build. The relations allowed in stakeholders.json come from the registry.
- **Vocabulary.** `data/vocab/vocab.jsonld` and `data/vocab/index.html` are generated from the registry. The vocabulary namespace is `…/data/vocab/#`.
- **Relationship UUIDs.** These live in `data/relationship_ids.json`. A relationship's identity is subject UUID | relation key | object UUID | date.
  - 2,439 edges make 2,393 relationships, because 46 edges are the same fact from a second source.
  - A relationship keeps its UUID through corrections to its quote, source or wording.
  - A different date makes it a different fact.
  - A relationship that disappears is retired automatically; its UUID is never reused, and it comes back only for the same fact.
- **Files.**
  - `data/relationships/<uuid>.jsonld`, one per relationship: typed by class, with an evidence list giving each source and quote.
  - Entity files carry shortcut statements, for example `memberOf`, plus `has<Class>` links to their relationship nodes.
  - `data/graph.jsonld` is the bulk dump.
  - Total linked-data size is about 20 MB.
- **graph.json.** Edges gain `relation` (the key), `relation_label` and `rel_uuid`. `type` keeps the source wording, so the page's styles are unchanged.
- **Owner decision pending.** Register a w3id.org namespace, and move the vocabulary and entity IRIs to it before anyone outside links to them.
- **Not done.** Outside identifiers (Wikidata, LEI, CIK), SHACL, typed quantities, and expansion through a real JSON-LD processor (installing one was blocked here).
- **iCloud warning.** The repo sits on the iCloud-synced Desktop. iCloud has created " 2" and " 3" duplicates inside `.git` (refs and index) and in `data/entities/`, and the refs broke a `git fetch` once. Move the repo out of iCloud.
14c. **Network on phones:** the PROPOSALS and AI COMPANIES, BY ROLE column headings overlap each other at 390 px. This was there before 18b388c; the UI session reported it on 2026-11-27.
14d. **Planner cleanup:** after c306c42 removed the planner grid, the `#pl-mx-box` toggle wiring in planner.js no longer does anything. Remove it in the next planner change.
14b. **Prediction board follow-ups:** proxy-advisor questions (recommendations aren't reliably public); per-proposal exclusion and withdrawal questions once 2027 filings are recorded; ask A vs ask B conditionals; calibration chart and season write-up; LMSR "scenario" sandbox; a route for forecasters without GitHub (Tally or similar); a structured `withdrawal_reason` instead of keyword matching; a link for the Wolfers and Zitzewitz citation. Pre-existing: `task=fund-votes` also republishes the site.
15. **People follow-ups:** network.json records for `allianz-global-investors`, `jpmorgan-am`, `dimensional-fund-advisors`, `robeco`; rename "Church of England Pensions Board (National Investing Bodies)" so it isn't read as including the Church Commissioners; own-site source URLs for 11 organizations sourced to agendas; newer profile URLs for olga-hancock, adam-c-t-matthews, richard-manley; AI lines that describe firm work (Green Century, NYC Comptroller staff, CalPERS directors). Not yet covered: Capital Group, Fidelity, BlackRock, State Street, Nuveen, Calvert, Natixis, Generation IM, Columbia Threadneedle, DWS, Nordea, Parnassus staff; labor funds (AFL-CIO, Teamsters, AFSCME, SEIU), LGPS Central, AP7, HESTA, AustralianSuper, Nathan Cummings Foundation; PRI in Person 2024 and CII agendas.

16. **Safety asks follow-ups:** companies tied to labs but not in companies.json (Micron MU, Snowflake SNOW, ASML); the listing month in the filing-routes text is hard-coded until a third lab lists; link the Code of Practice chapter PDF directly; company whistleblower policies not reviewed.
17. **Lighthouse desktop performance** varies from 77 to 87 on the same code, so an occasional run under the bar of 80 is noise; re-run before chasing it. Polls are dated; recheck public_opinion.json twice a year.

## Owner actions

- **Before inviting forecasters beyond a small pilot:** have counsel look at the Prediction board (spec's coordination risk: proxy solicitation and "group" rules).
- **SEC question:** enter its result by hand in `data/forecast-resolutions.json` (with `source_url`, and `decided` if the vote comes before forecasts close on December 31, 2026); both if/then questions wait on it.

- Confirm or change the Lighthouse bar (ADR 0002).
- Decide on queue item 8.
- Supply three positioning points with sources for PRODUCT.md, or say to drop that section.
