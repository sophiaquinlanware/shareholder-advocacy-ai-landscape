# Design system

A description of the site as of round 2 (2026-11-25, branch `design/round2-structure`; plan in docs/plans/2026-11-25-round2-structure.md). It records the design. When the design changes, update this file in the same commit.

Owner direction, 2026-11-25:
- An internal working tool organised by the tasks a stewardship team does. Not a public showcase, and not flashy.
- "Largely just black and white, but where necessary, there is blue. For example, all the visuals should be blue."
- No decorative visuals. A chart appears only if it's drawn from `data/` and updates with it, and its type is chosen for what best shows how the data relates.
- Audience: practitioners. Plain labels, no definitions, no slogans.

This replaces the blue-green dark/light restyle of round 1 (d627574).

## Colours

One white theme (`color-scheme: light`). All colours are tokens on `:root` in `styles.css`. Contrast figures are measured on white.

| Token | Value | Role |
|---|---|---|
| `--bg`, `--surface` | #ffffff | page, cards, tables |
| `--ink` | #111111 | text (18.9) |
| `--ink-soft` | #6b6b6b | secondary text, grey uppercase labels (5.3) |
| `--line` | #e0e0e0 | dividers (non-interactive) |
| `--control-edge` | #8a8a8a | borders of inputs, selects, buttons, chips (3.45, WCAG 1.4.11) |
| `--head-bg` | #f6f6f6 | table header row, reason box |
| `--blue` | #1f4e98 | **the one blue** (owner, 2026-11-26: "any blue you have can you have it be this color blue"; sampled from the owner's image). Links, selected tab, selected controls, every data visual (8.1) |
| `--accent`, `--blue-1/2/3` | = `--blue` | kept as aliases |
| `--blue-mid` | #7995c1 | 60% tint: marks that must still read at 3:1 (Lab pathways filer lines and dots, unchosen bars) |
| `--blue-light` | #a5b8d6 | 40% tint: dark-canvas rings and the downstream-use category only (2.0 on white, 8.3 on dark) |
| `--accent-soft` | #e9edf5 | highlighted table row, upcoming pill |
| `--heat-1…5` | #e9edf5 … #1f4e98 | Value chain heatmap: 10/30/55/80/100% tints; white text on the top two (4.9, 8.1) |

Where two blues once told things apart, the second is a tint of the same blue, never another hue. On the dark network canvas the one blue is only 2.1:1, so blue nodes (proposals, cloud and model platforms, untyped companies) carry a thin light outline (`--g-label-soft`); the selected node keeps its thicker white stroke. Trade-off: proposals and cloud companies share the blue there; they sit in different columns and the panel names the type. **Scope of "every blue":** the blues and blue-lavenders became the one blue or its tints. Indigo (`--n-person`), cyan (`--n-response`, `--gn-response`, `--gn-tier-datacenters`) and teal stay: they are separate node-type colours on the network canvas, the owner's exception, and turning them blue would merge more types.

**Status pills** carry a text label and use shape and fill, not colour, to separate states.
- Route: open = solid blue · narrowing = dashed outline · closed = solid black · pending = grey outline.
- Proposal status: voted = grey outline · upcoming = blue tint · withdrawn = dashed outline · excluded = solid black.

## Data visuals: all blue

| Visual | Encoding |
|---|---|
| Proposals dot plot | x = meeting date; y = support (0–60%, or higher if the data needs it); one mark per voted proposal with a dated vote-results filing. Topic = shape, all in the one blue: data centres circle, social and economic square, governance triangle. Every mark is filled (owner, 2026-11-26: "Be consistent with the circles"); basis notes are listed under the table, and the key says how many plotted figures have one. Dashed line "50% of for + against". Marks sharing a date are spread 7px apart. |
| AI advocacy network | **Exception to all-blue and to the white page, by the owner's direction:** the graph box is a dark canvas like Obsidian's graph view (`--g-bg` #1e1e1e; owner: "the black background and colors like this so that the graph looks similar to an Obsidian graph"). One bright, distinct colour per node type (`--gn-*`, each 3.7:1 or more on `--g-bg`), **grouped by family** (owner, 2026-11-26: "the investors can all be shades of blue, the proposals yellow, the coalitions green and the value chain of AI in shades of warm tones from pink to red to orange"): investor types are blues; coalitions the only green; proposals and recurring asks yellow; companies by role run pink → red → orange in value-chain order (chips, data centers, cloud, labs, consumer, business, capital); people, policy and responses neutral. **Marks key:** a "Marks:" line under the colour key explains each mark shown in the current lens and view (ballot not yet held, filing deadline open, close to the resubmission threshold, seeking co-filers, rule coverage), each with a swatch on the dark background. Links are thin grey-blue (`--g-link`) and labels light (`--g-label`). The page, key, panel and List view stay white. Lab pathways keeps the `--n-*` colours on white. **Companies are typed by main role in AI** (roles.js, used site-wide; owner, 2026-11-26): Frontier labs, Chips and hardware, Data centers and power, Cloud and model platforms, Consumer products, Business and government products, Strategic investors. Each has its own colour (`--gn-tier-*`), and companies sit in role bands within the "AI value chain companies, by stage" column. The intro says the roles are this site's reading. **The selected node's label stands out** (owner, 2026-11-26): it is larger, bold and white on a blue `--accent` pill, while its connections' labels show in `--g-label-soft`. **Key controls** (owner, 2026-11-26: "only have the tabs … click it all lights up of the category vs click again and it cross it off"): each type chip cycles on click through shown → highlighted (chip fills blue; the rest of the graph dims to 12% and highlighted nodes are named when 25 or fewer) → crossed off (hidden) → shown. Several types can be highlighted at once. "Show all" resets every chip. No "only" links. The proposal-category key works the same way. When 25 or fewer nodes are shown, every node is named. **Labels never overlap** (owner, 2026-11-26: "Make it so it's always legible"). Each shown label takes the first free spot (right, left, above or below its node) within the visible area at the current zoom. Priority goes to the selected node, then companies and labs, then the most connected. A label with no free spot is hidden; its node is still named in the panel and the List view. Labels carry a dark outline, and the browser tooltip is removed. **Grouped 2D layout:** x follows the filing chain (people → filers → proposals → value chain, by tier → frontier labs; owner asked for a more specific word than "companies"), under column headers on an opaque top strip that nodes can't enter. Filer types each get a horizontal band, with no row labels: the key names the types (owner asked whether the axes help; the row labels were dropped as confusing). Policy, responses and public engagement sit in a top band. Size = number of connections. Links thin grey-blue quadratic arcs on the dark canvas. **Two views** (owner, 2026-11-26; plan docs/plans/2026-11-26-network-views.md): a Connections | Proposals switch directly above the graph. Connections shows who is tied to whom (no proposals); Proposals shows filers → proposals → companies, with All · Active · Past (active = ballot not yet held). The view is kept in the URL (`graph=proposals`); the Policymaker lens opens on Proposals; the proposal filters show only there. **Tool buttons** ("Show all", "My holdings", "Show asks not yet filed") are square, grey-filled, with no colour dot, so they read as settings rather than key items. **Gentle settling** (owner, 2026-11-26: "gently wiggly … nothing violent"): nodes start near their column, most of the layout runs before the graph is shown, and only the last few percent plays on screen with heavy damping (nodes drift a pixel or two). View and type changes do the same; the force sliders use a damped restart. **Full-width strip** (owner, 2026-11-26: "one black thick stripe in the page that connects to the end of the page", the same size for every lens): the graph is a full-bleed black band, `--strip-h` = clamp(520px, 78vh, 860px) (70vh on phones), unchanged by lens, view or filters. On screens 900px and wider the details panel floats over the band's right side as a white card aligned with the page column, and the graph is laid out to its left; narrower, the panel sits below. Once the layout settles, the whole graph is fitted into the band, centred, never zoomed past 100%, unless the viewer has already zoomed or panned. Column headings sit in a pinned strip at the top and slide sideways with the graph. A plain mouse wheel scrolls the page; pinch or Ctrl/⌘ + scroll zooms; drag pans. **Box size and shape** (owner, 2026-11-26): the box grows with the visible nodes (their total area at a comfortable density; 600–1,600px, 460–1,000px on phones) and re-sizes when types are shown or hidden. Nodes are kept inside a rounded rectangle (a superellipse, |x|⁴+|y|⁴ ≤ 1) rather than pinned to the box edges, so clusters stay under their column headings and only the corners round off (owner: "more spread out … more rectangular so it maps onto the linear graph axis"). Column and band targets are folded into it, repulsion reaches 60% of the box's shorter side, and the box allows more room per node. **Graph settings** panel (like Obsidian's): text size, label threshold, node size and link thickness (Display); orphans (Filters); grouping, centre, repel and link force, and link distance (Forces). Saved per viewer in localStorage, with "Reset to defaults". |
| Lab pathways | **Value chain, not proposals** (owner, 2026-11-26: the network "shows the proposal flow … the other graph … just points to the value chain"): the map shows only companies → frontier labs ties, headed "Value-chain ties: companies → frontier labs"; filers are listed in the routes table, and the AI advocacy network carries the label "Proposal flow". **Lab first** (owner, 2026-11-26; plan docs/plans/2026-11-26-lab-routes.md). Pick a lab (OpenAI by default), then: "Routes to {lab}" table, one row per tied company: tie (group, type, as of, source; "reported or unverified" kept from the data), strength (site rating 1–3, with reason), US proxy rights and next filing deadline (open with days left, or passed, computed live), filers with AI proposals there (named filings only, no exempt solicitations; long lists fold after six), related asks (site grouping by tie type, with counts filed there), past support on related asks (latest vote, dual-class flagged). Default sort: strongest tie, then open deadline. Phones show each row as a labelled card. Findings list under it ("No AI proposals filed here yet", companies by number of filers, open deadlines, not tracked). "Labs reached, by company": horizontal HTML bars in the 60% tint, the chosen lab's companies in the full blue. "Gaps in the tie data". Then the map: filers → companies → labs, filer column trimmed to the chosen lab's companies, labels wrapped (never cut below three lines), company → lab ties in the blue (width = strength), filer → company in its 60% tint (width = proposals filed). The company chips are a secondary filter, collapsed. All ties table collapsed at the bottom. |
| Policy and causality | Event nodes mid blue. Link type by dash pattern: led to solid · responded to dashed · restricts dotted · enables dash-dot · cited by sparse dots. |
| Disclosure scorecard | Met = solid blue, partial = hatched blue, silent = grey outline. |

**Fund votes** (from main, data session) use no palette on purpose: every vote is the neutral `.pill.pending` label, so no vote reads as right or wrong (PRODUCT.md "Never claim" 1). The table has a sticky first column (`.sticky-col`, with `scroll-padding-left` 330px on its box so a focused cell never hides under it), a left-aligned caption (`.fv-caption`), labelled filters (`.sr-label`) and a focus outline on the scroll box (`.table-wrap:focus-visible`).

Every visual has a text equivalent on the same tab: the proposals table, the network list view, the pathways tie table, the causality event table, and the scorecard evidence panel.

## Typography

Owner (2026-11-26), with a museum site's screenshot: "make it this font and this typographical aesthetic".
- One family: **Schibsted Grotesk** (Google Fonts, 400 and 500 only, loaded without blocking; `font-synthesis-weight: none`), fallback Helvetica Neue / Arial. Chosen as the closest free match to the screenshot's neutral grotesque after setting the same words in seven candidates.
- **Regular weight throughout.** Headings 400: h1 26px · h2 22px · h3 and sub-headings 17px, slight negative tracking. Emphasis is 500, never heavier.
- **Small labels are grey uppercase, 400, tracked .04em:** the eyebrow, tabs (13px), table headers, `dt`, legends, chart column titles (12px), card labels.
- Body 15px/1.55 · tables 13px · meta, notes, pills 12–13px.
- **Tabs:** hovering (on devices with a mouse) draws a thin (1px) blue underline that grows from the left; hovered text stays grey, so only the selected tab is black with a 2px underline. No motion under reduced motion.
- **Sticky page title:** once the header scrolls away, the sticky bar gains one line: the site name as a grey label, then the current page name (18px). Phones show the page name only. Hidden from screen readers (the selected tab already says it). The tab bar stays in full: since the six-section restructure it is one row, so the earlier tuck-on-scroll was removed. Scroll padding follows the bar's real height.

**Four text styles (design review, 2026-12-16).** A reviewer counted ten styles on one page ("large font, all-caps, mid-size, regular, slightly smaller, grayed-out smaller, blue links, bold header, slightly larger bold header, white text") and asked for three or four. The sizes are now tokens on `:root` in `styles.css`, and every `font-size` from 13.5 to 34px in the stylesheet reads one of them:

| Token | Size | Style |
|---|---|---|
| `--fs-major` | 30px | major header (was 26 to 34px) |
| `--fs-minor` | 22px | minor header: h2, section and card titles, the Principles opening sentence (was 20 to 24px) |
| `--fs-body` | 17px | body; a link is body text in `--blue` (was 16 to 18px) |
| `--fs-small` | 15px | secondary text, usually `--ink-soft`: notes, captions, chips, table cells (was 13.5 to 15.5px) |

Sizes snap up, not down, because the owner twice asked for larger text (2026-12-14). Outside the four: the site title (Helvetica Neue, 44 to 52px, now weight 600 because it "lacks visual weight"), and chart labels of 10 to 12.5px inside dense figures. The section menu stays uppercase (owner, 2026-12-14). Sizes set in JavaScript on SVG text are not yet on the tokens (queued in STATE.md).

## Motion foundation

Owner's motion brief (2026-11-26; plan docs/plans/2026-11-26-motion.md, staged). Stage 1:
- Lenis smooth scroll, synced with GSAP ScrollTrigger (`motion.js`). It is off under reduced motion, and the graph boxes keep native wheel zoom.
- One easing curve, `--ease` cubic-bezier(0.16, 1, 0.3, 1), also used as expo-out in GSAP, d3 and Lenis.
- Durations: `--dur-micro` 200ms, `--dur-reveal` 500ms, `--dur-trans` 800ms.
- An 8px spacing scale, `--s-1`…`--s-8`.
- Text #1a1a1a, with tabular numerals everywhere.
- Only transform and opacity animate.

The owner kept plain white, the grotesque and the always-visible page title over the brief's off-white, serif and hide-everything nav.

Stage 2:
- **Headline reveal:** each page's h2 is split into its rendered lines; each line rises from behind a clipped box (500ms, 90ms stagger, `--ease`), then the lines turn inline again, so the heading wraps normally. Under reduced motion it is a 200ms fade. The site title stays still, because it is the page's largest paint.
- **Font:** self-hosted (`fonts/schibsted-grotesk-latin.woff2`, preloaded) with an Arial fallback matched to its width, ascent and descent.
- **Numerals:** tabular figures only where figures line up (tables, `.num`, chart text), because in this font they also widen commas.

## Layout

- `.wrap` max width 1200px, 16px side padding. Dense: tables at 7px × 10px cell padding.
- Breakpoints: 800px (graph side panels drop below) and 600px.
- Radius `--radius` 6px; pills 999px.
- Wide tables and charts scroll inside their own box (`.table-wrap` and `.chart-scroll`, both positioned so nothing escapes); the page never scrolls sideways.

## Sections and views (engagement order)

Site name: **"Shareholder advocacy on AI"** (owner request, 2026-11-26, commit 78b0efd), with a one-line tagline saying who the site is for.

Six sections, in the order of an engagement cycle (owner, 2026-11-26: "like you are an analyst from [Parnassus] ... eliminate any redundancies ... It feels chronological ... clear why each thing is there"; plan docs/plans/2026-11-26-analyst-restructure.md). Each section opens with the question it answers, then a row of views:

- **Deadlines and votes:** Key dates and findings (`#start`) · AI proposals on upcoming ballots (`#upcoming`) · New SEC filings (`#new`)
- **AI value chain:** Chips to AI products (`#value-chain`) · Listed companies tied to each lab (`#pathways`)
- **Company profiles** (under Stakeholder network, beside Investor profiles; owner, 2026-12-10; was "Look up a company" under Proposal network): one company (`#company`) · AI disclosure scores (`#parnassus`) · Shareholder proposal rights (`#rights`)
- **Proposals and results:** All AI proposals (`#feed`) · How fund families voted (`#votes`) · Results of private engagement (`#outcomes`; moved here from Network and contacts, owner 2026-11-26: that section maps the network and players)
- **Network and contacts** (owner, 2026-11-26; was "Investors and contacts"): Network of investors, proposals and companies (`#network`) · Heads of stewardship and engagement (`#people`; owner: no count in the tab, name them by their job titles)
- **Laws and rules:** AI laws and rule changes (`#causality`)

Labels say what each view holds (owner, 2026-11-26: titles "not enough information that is precise about the actual information stored in each tab"). The line under each section tab lists its contents. View buttons with a count (`data-count-label`) are filled from the data by `labelCounts()` in app.js.

Both rows follow the WAI-ARIA tabs pattern (`aria-controls`, `aria-labelledby`, roving tabindex, Left/Right/Home/End). Every view keeps its own address, so old links open the right place; `#why` goes to the Policy map, `#weigh-in` and `#water` to Upcoming votes, and any unknown hash to the Overview. On phones the section row scrolls sideways on one line.

One vocabulary: company roles from `roles.js` everywhere (the value-chain tiers use the same labels), and proposals classified only by the four categories in `data/asks.json` (shown as "What it asks about").

## Components

- **Header:** h1 (no logo; owner, 2026-11-27: "dont ahve any logo here at all"), a one-line description, the SEC check date, then the header art: blue ridges with one trail node per section (no per-view dots; owner, 2026-11-27: simpler) climbing a jagged main peak, after the owner's reference mountain but wider at the base. On screens 641px and wider the summit sits right of the title.
- **Network year label:** the timeline plays three seconds a year (owner, 2026-11-28: "go slower"); while it plays, the year shows large at the band's bottom left, above the Key button, in orange while playing. The graph keeps its full size (owner, 2026-11-27: "dont shrink the graph"). A test checks that no node sits under it.
- **Scenario modelling (2026-12-10):** opens on "Your plans", cards styled like the Prediction board's (`.bd-card` with a blue left edge; a plan open in the planner but not saved has a dashed grey pill). Choosing one shows numbered questions (`.sim-qn`, a blue disc). Recorded votes are blue dots. Scenario outcomes are green: the dot plot fills dots at or above the bar and leaves the rest hollow, and the path bars run in greens with grey for "blocked by the rule". Charts are drawn at the width they're shown at, so chart text stays 12px. The role-play transcript sits in a dashed box headed "Not data".
- **Prediction board order:** highest first in every view: crowd forecast, else starting estimate, else your forecast, else the scenario figure (order only). Scenario figures sit in grey dashed boxes, never green, so they aren't read as proposals that succeeded.
- **One company × ask grid:** a view of All AI proposals ("Support over time" | "Each ask by company"; owner, 2026-11-27: one page, different ways of viewing the data). `#tracker` opens that view. The planner has no grid of its own and links to it. A square opens that company and ask in the planner.
- **Proposals chart click:** a mark brings its proposal to the top of the table, right under the chart, and the mark, row edge and title turn orange; the chart stays in view.
- **Sections (owner, 2026-11-27: fewer tabs, context on click):** About · AI value chain · Effects of AI · AI governance (was "Laws and rules") · Stakeholder network (tabs: Stakeholder graph (renamed from Network of stakeholders, owner 2026-12-10), Company profiles moved here, Investor profiles, Research and advocacy groups, People; owner, 2026-11-28. The two profile tabs (profiles.js) list every investor or group from data/graph.json, searchable by name and type; a pick opens its sourced ties grouped by kind, with "Show in the network graph") · Advocacy proposals (tabs: Proposals graph, Every AI proposal, Upcoming ballots and deadlines; Company profiles moved to Stakeholder network 2026-12-10; owner, 2026-12-10: the Plan and test view "Upcoming deadlines" folded into Upcoming ballots and deadlines, last, with `#start` opening it; owner, 2026-12-09: one company's proposals, deadline and filing rights belong with the proposals, and its dropdowns name what they filter. Fund family votes and Results are closed folds under Every AI proposal, since both are views of the same proposals; `#votes` and `#outcomes` open them. Parnassus's reported company changes sit under the AI disclosure scores fold) · Plan and test (its last tab is "Scenario modelling"). The section menu spreads to end under the header summit on screens 900px and wider. About holds only the principles, the author's intention and the sources note. Each graph page names its own graph: "Network of stakeholders" or "AI shareholder proposals".
  - **Network and Proposals are two sections** (owner, 2026-11-26 to 28: "two different tabs will give you totally different pages"), each its own page, sharing one graph: the graph's section moves into whichever is open, and the section sets its view (Connections or Proposals). No view toggle is shown. Network also has the contacts tab. Under the Proposals graph, folds hold every AI proposal (chart, list, each ask by company), upcoming ballots, fund family votes and results of private engagement. `#feed`, `#upcoming`, `#tracker`, `#votes` and `#outcomes` open Proposals with that fold open; `?graph=proposals#network` and the Policymaker lens open Proposals.
  - **A node's record in the panel** (both pages): a proposal's meeting and filing dates, why it ended, vote results, how each fund family voted (N-PX; rows not yet reviewed say "auto-detected, not yet reviewed") and the rules that reach its ask; a company's asks with their furthest step, filings and best support, and the commitments it made. Value-chain ties (supplies chips, provides compute, and so on) draw as lines between companies. The List view carries the same record in a folded Record column.
  - **Engagement lines, in both tabs and in the Key:** dash-dot = met the company ("engaged directly"); dash-dot-dot = wrote to it ("wrote to", "joined an investor letter to", "sought engagement"); long dashes = a coalition acted there ("focus company of", "lists a member filing at", "made the case at", "announced member filings at").
  - **Engagement in the Proposals view:** "engaged directly" and "focus company of" ties show beside filings, with the people at those organizations (owner: "be sure you are getting all engagements for each org and graph them").
  - **Effects of AI** (`#topics`, topics.js, data/ai_effects.json; owner, 2026-11-28): 7 areas and 36 effects, AI safety and alignment of frontier models first. Clicking an effect opens its dated evidence, the rules that reach it (status, source, and a link to AI governance where the rule is on that page), the recurring investor asks that cover it (each with its filings and polls) and the AI safety asks for labs. "No ask yet" marks effects no recurring ask covers. Safety asks (`#asks`) fold in below.
  - **Folded views:** AI disclosure scores and proposal rights fold under Company profiles (a tab of Stakeholder network); fund family votes and results of private engagement fold under the Proposals graph. Old hashes (`#parnassus`, `#rights`, `#votes`, `#outcomes`, `#asks`) open the host view with the fold open.
  - **Picking a proposal** (a chart mark or a table row) also opens how each fund family voted on it.
- **Deploys show at once:** the build tags every local script, stylesheet and data URL with `?v=` and a hash of the built files (scripts/build.mjs), on the preloads and the fetches alike, so a new deploy isn't held back by GitHub Pages' 10-minute cache. Fonts are left untagged so their preload matches the stylesheet. Tests that stub a data file match `**/data/x.json*`.
- **Value chain size and width (owner, 2026-11-28):** a filled circle's size is a market share, compared only among companies measured the same way (same measure, segment, source and year; named in the key); every other circle is hollow ("size not known among peers"), with any figure in its panel. Line width is the share of the supplier's revenue from that customer, from the supplier's own filing (solid); other ties stay thin in their type's dash. Deal values are in words in the panel and the tie table, never in the width.
- **Graph pages start clear:** opening Stakeholder network or Advocacy proposals again resets search, topic, year, timeline, type and category chips, Active/Past, selection and Graph/List; the first view of a visit keeps what its link asked for.
- **Sortable table:** `<th aria-sort>` with a `<button class="th-sort">`; the active column shows ↑ or ↓.
- **Status filter:** buttons with counts (`.status-btn`, `aria-pressed`).
- **Count line:** `aria-live="polite"`; it states what the filters show. On the lookups, People and Every AI proposal it is read aloud only (`.visually-hidden`), because the search box, status buttons or chart already show the number (owner, 2026-12-11). Nothing sits under an unused lookup.
- **Effects of AI boxes:** two packed columns (`.tp-col`, topics.js), split so both end as level as possible; one column in the original order below 936px (owner, 2026-12-11).
- **Support chart:** runs the full width of the screen like the causal map, with its words on the page's text edge; redrawn when the window's width changes (owner, 2026-12-11).
- **Company detail:** `<details class="co-detail">`, with summary "Company TICKER: status".
- **Summary list:** `dl.summary` on Company lookup.
- **Reason box:** `.reason`, on withdrawn and excluded proposals, with the reason and source or "Reason not yet recorded".
- **Legend chip:** `.leg`. When switched off: struck through, dashed border, hollow dot.
- **Source link:** `.src`. Missing sources show "source pending" (`.unverified`).

## Lenses (AI advocacy network)

One dataset, several views. `lenses.js` holds every lens (`window.LENSES`). Each lens has:
- a label;
- `sizeLabel`, so the intro reads "Node size = …";
- default layers;
- a size function;
- rings;
- actions.

A new lens is one more entry. `rules.js` holds rule-based settings with comments; today that is the secondary-source domain list used for edge confidence.

- **View as:** native radios in a `<fieldset class="lens-pick">`, styled as chips. The choice is kept in `?lens=` (shareable) and `localStorage["lens"]`; the URL wins. Switching applies the lens's layers and resets topic and year. A hidden live line states what changed.
- **What you can do:** `.net-actions`, at the top of the node panel. It holds facts only: where, when, who, counts and links, never advice or how to vote. It is left out when the lens has nothing for the node.
- **Edge confidence:** `.conf` text in `--ink-soft` on every connection: verified, reported (secondary domain or "UNVERIFIED" in the edge text), or inferred (no URL). On the graph, inferred lines are dotted `1 3`, and membership lines stay dashed `3 3`.
- **Rings:** dashed `--accent` ring for "Upcoming vote", always also stated as text (`.ring-note`, List view Status column). The keyboard focus ring is solid `--ink` with a white gap, so the two differ by shape.
- **Keyboard:** the graph is one tab stop (`role="application"`). ↑/↓ (and ←/→) step through visible nodes, companies and labs first, then by connections. Home and End jump to the first and last. Enter opens the panel and Esc clears it. `#net-kb` announces each step.
- **Labels:** off by default (owner, 2026-11-25: "don't label the nodes until you click on a node, and then … label all the connection nodes"). Selecting, hovering or keyboard-focusing a node names it and its connections. Graph settings → Filters → Labels turns all labels on (saved per viewer).
- **Impact investor marks (Phase 2):** each is drawn on the node and stated in text: panel, List view Status column and the keyboard announcement.

  | Mark | Radius | Stroke | Token |
  |---|---|---|---|
  | Keyboard focus | gap r+1.5, ring r+3 | solid 2px | `--g-focus`, gap `--g-bg` |
  | Upcoming vote | r+6 | dashed `4 2` | `--g-ring` |
  | Proposal deadline | r+9 | solid, plus a 3px countdown arc (full at 90+ days) | `--g-window` |
  | Seeking | r+12 | dotted `1 3` | `--g-seeking` |
  | Resubmission | bar under the node, plus "!" | 3px | `--g-risk` |
  | Ask coverage: covered / partial / no rule in this map (Policymaker) | r+9 | solid 2.5px / dash `8 3` / dotted `1 3` | `--g-ring`, `--g-ring`, `--g-risk`; panel glyphs ● ◐ ○ |

  - The deadline ring pulses twice (5s) and then stays still. It never pulses under reduced motion, and Graph settings can turn the pulse off.
  - Deadlines and thresholds come from `rules.js`, never from page copy.
- **My holdings:** a button with `aria-expanded` opens an inline region (a labelled textarea, Apply, Clear). Tickers are kept in `localStorage["holdings"]` only. Unheld nodes fade to 15% and their labels hide. A persistent live line reports what was found.
- **Topics not filed** (Impact lens toggle, `aria-pressed`):
  - Ghost nodes (kind `gap`) are hollow with a dashed `--g-label-soft` outline, joined to their company by a dashed `5 3` line.
  - Every line states the scope: "in this dataset (N companies with AI proposals tracked)".
- **Find a path to…** (person and filer panels): a breadth-first search over people, coalition, co-filing and filing edges.
  - Every hop is labelled with its source; inferred co-filing and shared coalition membership are named as such.
  - Focus goes to the summary. Esc in the panel clears the path.
- **Individual investor feed (Phase 3):** this lens opens on a list (`#net-feed`), not the graph. `view=feed|graph` is kept in the URL.
  - **Input:** a search form, "Your tickers or fund name". Tickers become My holdings; the fund is kept in `localStorage["fund"]`.
  - **List:** a `<ul>`, one `<li>` per upcoming AI proposal: an h4 for the company, the summary (`plain_summary` or the title), `<time>` and the proxy link.
  - **Fund line:** "How your fund voted last year" uses the Fund votes tab's join and wording (`window.FundVotes` in votes.js).
  - **Switching views:** "See the bigger picture" shows the graph with the overlay and moves focus to "Back to the list". Going back returns focus to "See the bigger picture".
  - **Terms:** disclosure buttons (`.term`, `aria-expanded`) with an inline definition (`.term-def`); Esc closes it. The text lives in `GLOSSARY` in lenses.js.
- **Policymaker lens (Phase 4):**
  - **Ask nodes:** recurring asks from `data/asks.json`, kind `ask` ("Recurring ask", `--gn-ask`). They're added while this lens is on, each with its proposals beside it and coverage edges to policy nodes (`data/coverage.json`; partial edges dashed `8 3`).
  - **Marks:** "Covered by a rule in this map", "Partially covered" (plus "not yet in force" where it applies), or "No rule in this map reaches this". With no entries it reads "Coverage not yet assessed", never "no rule". Every mark says "this site's reading, not yet confirmed by a person" while unreviewed. No entry is "full" today, so the solid ring doesn't appear yet.
  - **Panel ("This ask"):**
    - recurrence by status;
    - support by year: range and average. The average is an exception to the site's no-average rule, by the owner's spec; it is labelled as computed by this site, with dual-class and unlinked figures stated;
    - coverage lines;
    - company actions in the Causality map that mention the ask (by the ask's match terms). Nothing is called a "commitment", because the data has no such field.
- **Year scrubber (all lenses):** "Show the network up to {year}" sits under the graph and its panel, outside the graph box, so List view shows it too (owner's spec: "under the graph"), with one button that renames itself between Play and Pause, stepping one year every 1.5 s. The open panel refreshes when Play stops, not on every step, so focus inside it is never lost.
  - **What it caps:** proposals by year, and `ev-` events by date. Companies, filers and labs stay.
  - **Single year:** with one year chosen in the year select, the slider is disabled, with the reason given.
  - **URL:** `upto=` in the URL; a lens switch resets it.
  - **Announcements:** one live message per step, and "Stopped at {year}".
- **List view:** every visible node, with Name, Type, Connections (sortable), Status and What you can do. It is the text equivalent of the graph.

## Focus and motion

- `:focus-visible` draws a 2px `--accent` outline. On accent-filled controls the outline is `--ink`.
- `prefers-reduced-motion`: no transitions, the network settles before drawing, and focus jumps instead of animating.

## Company roles (site-wide)

Every view classifies companies the same way, by **main role in AI** (roles.js), with secondary roles listed as "also" (owner, 2026-11-26: "use this to differentiate companies throughout the UI"). The categories come from research into how the EU AI Act, the UK CMA, the OECD and investor stewardship guides classify AI companies. They are role-based (developer, infrastructure, platform, deployer), with deployers split by who is affected:
- Frontier labs
- Chips and hardware
- Data centers and power
- Cloud and model platforms
- Consumer products
- Business and government products
- Strategic investors

Roles are derived from the data session's sourced tiers and consumer/enterprise tags. Four overrides are stated in roles.js. The classification is shown as "this site's reading". The old "sectors" filter is replaced everywhere. The Value chain tab's per-tier counts still come by tier, so its deployers row reads "Consumer and business products".

## Named rules

1. Colours only through tokens.
2. Every fact carries a source link or "source pending". Network connections show a confidence marker instead.
3. Wide content scrolls inside its own box, never the page.
4. No decorative visuals; every visual is blue and has a text equivalent.
5. Counts, ranges and lists come from the data, never typed into copy.
6. Plain labels; no definitions, explainers or slogans. The one exception is the Individual investor lens, which has plain-language definitions behind `.term` buttons, as the owner's spec asks.
7. **No gradients, ever** (owner, 2026-12-14: "Don't have a gradient ever within one tab … Color should always be solid"). Every bar, cell, chip, card and shape is one solid colour. Shading that shows an amount changes from one cell to the next, never inside one. Keys for a scale use solid steps. Hatching (stripes) is a pattern, not a gradient, and stays. **One exception:** the header hills fade into the page (owner, 2026-12-14: "don't have it be a sudden line change, have it fade into"), with a light scatter of nodes on the back hills, fewer than the first mesh.


## Lines and controls (owner, 2026-11-26)

- **Full-width hairlines** ("lines all the way through the sheet … not overdoing it"): the header, section bar, row of views and footer each sit on a line that runs edge to edge, matching the full-width graph band.
- **Views are page tabs** (owner: the view buttons looked like filters): folder tabs standing on a full-width line, the open view white with a blue top edge and joined to the page, the others grey. On phones they form one row that scrolls sideways.
- **Select boxes** use one centred chevron in every browser.
- **Laws and rules filters:** region (with counts; the jurisdiction list narrows to the region), jurisdiction and legal status. Each event node is marked by status: in force (ring around a filled dot), not yet in force (hollow), nonbinding or voluntary (light fill), revoked or superseded (grey, struck through), investigation (dashed), plain event (filled), with a status key. Lanes grow with their stack of events. The panel shows region, status and a "secondary source" note; the list view adds Region and Status columns. "Show everything" clears the filters.
- **Dated timelines:** every month label on the Laws and rules chart carries its year ("Jun ’25"), so any part of it read alone is dated.


## Motion, stages 3–10 (owner: "finish everything", 2026-11-26)

`motion-layer.js` watches views as they render and animates each piece once, when it first scrolls into view (transform and opacity only, one easing; nothing under reduced motion):
- **Numbers count up:** bar counts, heatmap cells, anything marked `data-countup`. Screen readers get the final figure.
- **Charts draw in:** Lab pathways and scorecard bars grow from the left; the proposals dot plot, the heatmap and the Laws and rules map fade in by position.
- **Rows and steps stagger in:** table rows (again after a filter redraws them), the New SEC filings timeline, engagement steps and the findings cards.
- **Tab switches crossfade** with the View Transitions API where supported (not under reduced motion or in automated test browsers).
- **Skeletons:** an empty panel shows grey placeholder bars until its data draws.
- **Micro-interactions:** link underlines darken on hover, finding cards lift 3px, buttons press to 0.98, table rows highlight, chips give a small press, and a 2px scroll-progress bar runs along the top of long pages.
- **Quick search** (`quicksearch.js`): Cmd/Ctrl+K or the header's Search button finds companies, investors, coalitions, people, labs, sections and views, and goes straight there.
- **Phones:** ordinary tables become stacked cards labelled from their column headers. The heatmap, fund votes, Lab pathways routes and the network list keep their own layouts.

Not built from the brief, by owner decision: off-white background, serif headings, and a nav that hides entirely on scroll.

## Other additions (2026-11-26)

- **Lab pathways:** two-step routes (company → company → lab, both ties sourced) and investors holding the companies tied to the chosen lab (latest Form 13F; "a holding is not a vote or a filing").
- **Network:** direct engagements list their steps (date, what happened, source, page; "reported by the investor") and have a key entry; the path finder switches to the view that holds a route.
- **Laws and rules:** lane names stay pinned while the chart scrolls.
- **How fund families voted:** a pass-through voting table ("No program found on the pages checked" for null, never "no").
- **Tables:** `aria-sort` only on the sorted column.

## Your portfolio and planner drafts (2026-11-26)

- **Your portfolio (network):** the shareholder's view. Load an investor's reported holdings or pick companies; held companies carry a white ring and their names; links from them stay bright and the rest fades. The table under the graph answers "where do I have reach": frontier labs tied, AI proposals and ballots, who already files, next filing deadline, and a link into Plan an engagement. Wording is data-only: "A holding is not a vote or a filing."
- **Proposal colour:** neon yellow #ffff1a, so it never reads as the orange of company roles or the resubmission ring.
- **Planner drafts:** documents print alone (title, body, numbered sources with full URLs) and end with the "check every fact" footer; the escalation card states facts per rung and never recommends one.

## Every chart works as a screenshot (owner, 2026-11-26)

"Have it so that this visual could be screenshotted and all relevant info is there." Each chart has a title naming the data, a subtitle with the measure, count and years, its key and a source line naming the site (helpers `figHead`, `figSource`, `yearSpan` in app.js). The Proposals support chart draws calendar-year bands. Two exceptions, by owner decision:

- **Network:** the black band shows only the nodes. A small "Key" button at its bottom left opens a panel with the title, view, years, colour key, ring marks and source, for screenshots.
- **Causal map:** an open workspace with no card. The lanes, time bar and year strip run to the right edge of the screen.

Commas: `tabular-nums` widens commas and semicolons in this font, so it is set only on figure cells and axis ticks.

## Value chain interactions (owner, 2026-11-26)

The ties draw in from chips to AI products as the reader scrolls: a soft-edged mask that never undraws, and is drawn at once with reduced motion. Tapping a line (or Enter on it) traces it and every tie upstream and downstream of it in orange (#e8590c); tapping the chart again clears the trace.

## Your portfolio: the fund you play as

Loading an investor's holdings marks that investor's node in the network. It gets a white glow, a thick white ring, its name, and bright white lines; the companies it holds keep their usual colours.

## 2026-11-28: streams and scales
- **Value chain line width:** one square-root scale of estimated US dollars a year through each supply tie (data/value_chain_amounts.json; method, basis, quote and source per tie; reported estimates marked). No sourced amount: a hairline in the tie type's dash. Ownership stakes are not supply and stay hairlines. Key shows $1B, $10B, $50B samples.
- **Value chain trace:** lights stage by stage, left to right (420 ms a stage); each company turns orange as the trace reaches it. Reduced motion: at once.
- **Proposals graph stream:** clicking a proposal lights its filers and campaigners, the coalitions among their memberships that engaged that same company, the networks those coalitions sit under (VWFI → Ceres), the company and the people at those organizations. Coalition membership lines show in the Proposals graph where the coalition files or engages.
- **Scenario modelling:** "Actors and their strategy sets" (was "Take a seat"); actors: Proponent, Target company (with the note that a proposal may aim at a lab through it), Frontier lab reached, Fund family, Proxy advisor, Policymaker.
- **Value chain key:** two labelled rows: "Line width: dollars a year" ($1B, $10B, $50B, no amount found) and "Line pattern: type of tie". Patterns are kept on thick lines, scaled with the width.
- **Network graph outcome lines:** listed first in the marks key. Green: the company committed to act (withdrawn) or a majority vote. Red: voted and not adopted (under 50%), with the SEC resubmission thresholds noted; no "failed".
- **Graph column:** "AI value chain companies, by stage" (short: "By stage"), matching the AI value chain page.
- **Header art:** mesh points can be dragged (hdrdrag.js); mountain outlines and mesh lines that share the point follow; double-click puts a point back; nothing is saved. No glow on the summit.
- **Planner:** opens blank on each new visit; entries are kept for the visit only (sessionStorage). A shared ?plan= link still opens that plan. The shortlist is still kept in the browser.
- **Effects of AI wording:** labels use the field's terms (e.g. CBRN misuse uplift, scheming and deceptive alignment, RSPs, gradual disempowerment, superintelligence); each effect's detail opens with one plain sentence defining the term. No intro paragraph or date on the page: the section line says how to use it. AI safety asks: each ask is a collapsed row that opens on a click.
- **About:** one-line heading; the intention in the owner's words; each principle one sentence; sources listed, then scope.
- **Planner wording:** "Shareholder ask (the action a proposal requests of the company)"; options "Label · N proposals filed"; "Copy a link to this plan", noting it is a web address, not a file.
- **Value chain direction:** arrowheads where each line meets its customer (supplier → customer; owner → company), sized to the line, coloured with it; keyed as "Arrow: direction". A trace draws orange along each line in that direction, stage by stage. Tapping a company: its own ties in full orange, its suppliers' and customers' onward ties in pale orange (they may not involve the company), said in the status line and key. Panel headings "What X supplies, makes or owns (n)" and "Who supplies, makes for or owns X (n)", blue uppercase with a rule; an empty list says it is a gap in the data.
- **AI disclosure scores grid:** criteria run down the side as rows (labels level), grouped under pillar bands; companies across the top with their score bar (owner, 2026-11-28).
- **AI governance timeline:** stacked events 36 px apart (was 15, then 24), lanes at least 110 px, 46 px of width per event (owner, 2026-11-28: lines spread further apart).

## 2026-11-28: performance and smoothness (owner: "no jumping scrolling or delayed click selections … a mature feel")
- **Graph first open and view changes:** the off-screen layout runs in short slices, so the page keeps responding; the band shows "Laying out the graph…" (and is marked busy) until the graph appears, then settles on screen as before. Same ticks, same final layout.
- **Graph on-screen settle:** lighter collision and repulsion passes for the last few percent, ending a little sooner; the overlap pass at the end is unchanged.
- **Graph key chips:** highlighting restyles at once with no re-layout; showing or hiding a type repaints at once and the re-layout follows in slices.
- **Graph clicks:** a click no longer restarts the layout (only dragging does), so the graph stays still and the selection paints at once.
- **Graph labels during a zoom glide:** labels ride with the graph and are re-placed once when the glide ends; pinch and Ctrl + wheel re-place them at most once a frame.
- **Scrolls the site starts** (value-chain glide to details, jumps to a heading, row or ledger) go through one helper (MOTION.glide): one scroller and curve; a wheel, touch, press or scrolling key cancels it; a delayed glide is dropped if the reader has scrolled more than 40 px; reduced motion jumps. Focus moves to re-drawn controls no longer scroll the page.
- **Deep links:** the asked-for section is open at the first paint (no flash of About), and the section menu is spread under the summit before the first paint.
- **Loading views** keep a screen's height until they draw (empty, or busy while fetching), so the links and folds after them don't jump. Company profiles are exempt (short picker).
- **Sticky page title:** the bar grows over the content under it instead of pushing the page down by a line.
- **Fold addresses** (#votes, #outcomes and the others) land on their fold after the views above it have drawn.
- **Data:** Effects of AI and the lab-routes file load when their page is first shown; network.json loads only if graph.json is empty; published data files use the browser's cache (their addresses are versioned).
- **Typography pass (owner, 2026-11-29: spacing and typography only):** all-caps labels tracked at 6% (Butterick's 5–12%); long all-caps panel headings in sentence case; in-between sizes (10.5, 11.5, 12.5, 13.5 px) rounded to the scale (12, 13, 14) except chart labels; intro text 15 px at up to 72 characters; balanced heading wraps, no one-word last lines; more space above headings than below; finer link underlines; curly quotes and apostrophes in page text.
- **Effects of AI as a coverage table (owner, 2026-11-29; layout proposal A):** one row per effect, grouped by area; columns Evidence (count, latest year), Rules that reach it (one square per rule found, coloured by status, so it reads as a count; the bar implied a scale out of 3), with headings pinned under the menu, Investor proposals filed (bar on one scale, with the number of asks), Lab safety asks; an empty cell reads "none" so gaps line up. A row opens its record underneath, in orange. "Fewest asks first" lists every effect by coverage. Phones show each row as a card.
- **AI governance key (owner, 2026-11-29):** each status and line type in the key is a button; clicking one rings its events (or colours its arrows) in orange and fades the rest; clicking again clears it.
- **Value chain spacing (owner, 2026-11-29):** shorter columns spread down the height of the longest, at most 2.5 rows apart.
- **Effects of AI table wording (owner, 2026-11-29):** cells carry their units ("4 sources, latest 2026", "3 rules", "11 proposals asking for …", "3 asks" with their names); columns "Shareholder proposals filed" and "Safety asks for labs". Area "How customers use AI" renamed "High-risk deployment: military, surveillance and fossil fuels".
- **Effects of AI order and heatmap (owner, 2026-11-29):** within each area the most engaged effects come first (shareholder proposals, then lab asks, then rules, then evidence). A Table | Heatmap switch adds a clustered heatmap: one row per effect, columns Evidence, Rules in force, adopted, proposed, Voluntary codes, Shareholder proposals, Safety asks for labs, shaded on one count scale (none, 1, 2, 3–4, 5–9, 10+) so one rule never looks like 25 proposals; rows ordered by average-linkage clustering with the tree at the left; a row opens its record below.
- **Effects of AI heatmap redrawn (owner, 2026-11-30: "the evidence axis doesn't make sense", "these groupings are not clear"):** an HTML table titled with n. Columns are only ways of acting on an effect: binding rules (in force or adopted), proposed rules, voluntary codes, shareholder proposals, lab safety asks. Evidence moved out of the grid into each record. The unlabelled clustering tree is replaced by five named groups by which channels reach an effect (proposals and lab asks; proposals only; lab asks only; rules or codes only; no engagement recorded), most proposals first within each. Every cell prints its count; full effect names wrap; short column labels on phones.
- **Effects of AI: Topics, then Gaps (owner, 2026-11-30):** the coverage table is gone. Topics restores one box per area with its effects as chips (a chip opens the record), for learning the field; Gaps is the heatmap, for seeing where nobody is acting yet.
- **Network profiles (owner, 2026-11-30):** every profile reads name and type, then who they are, then "Ways to engage" (was "Engagement levers"; people listed as "Contact:"). "Find a path to…" became a plain question, "How is X connected to another company or organization?", with one line saying what it draws, a visible label and a "Show the connection" button.
- **Company profiles reason filter (owner, 2026-11-30):** "Any reason included" now reads "Why it's on this site: any reason", with options in plain words: signed a public AI safety commitment; had an AI shareholder proposal on its ballot; engaged by investors on AI; signed a major AI compute or infrastructure deal.
- **Gaps view rebuilt and safety asks moved (owner, 2026-11-30):** columns are binding rules, proposed rules, voluntary codes, proposals filed and proposals that succeeded (a majority of votes cast, or withdrawn after the company agreed; critical-of-ESG lead filers left out), so it shows where people are trying and where it is working. Lab safety asks left the grid. Rows grouped under the same area headings as Topics, which are larger and bolder than the indented effect rows. A record opens with one sentence on the effect, then "What has been done" (rules, shareholder proposals with filed and succeeded counts, lab safety asks), with evidence folded at the end. The "AI safety asks for frontier labs" fold now sits inside the AI safety box in Topics and widens that box when open.
- **Planner grid removed (owner, 2026-11-30):** "Your target against the record" left the planner; the empty planner shows only its prompt. Where to focus gained "This ask at other companies": the highest support the chosen ask has had at each other company (critical-of-ESG lead filers left out), with a link to the full grid in Proposals and results.
- **Gaps totals and timeline end (owner, 2026-11-30):** Gaps opens with "Totals by area": each column summed per area on its own scale (none, 1–2, 3–5, 6–10, 11–20, 21+), an All areas row, and how many effects in each area have no binding rule. Column headings sit just above the rows. The AI governance timeline keeps 280 px at the right so the latest event and its label show in full.
- **Overlaps removed and sources listed (owner, 2026-11-30):** the Gaps summary is now the share of each area's effects with a binding rule, a shareholder proposal and a proposal that succeeded (bars, least regulated area first), replacing summed totals that counted a rule or proposal once per effect. An effect's record lists each ask's counts (filed, succeeded, median support) and links to Advocacy proposals for the filings, and lists each rule by name and status, opening its event in AI governance (`window.czOpen`). "Frontier labs you can file at" left the value chain's tabs and sits inside the safety asks fold (#listed-labs still opens it). About gained "Every site this site cites", read from data/sources.json (built weekly by scripts/build_sources.py) with the overview pages in data/discovery_sources.json.
- **Proposal areas match Effects of AI (owner, 2026-11-30):** the four proposal categories are replaced by the seven Effects of AI areas in data/asks.json; an ask spanning several areas takes its main one (customer due diligence: high-risk deployment; oversight and reporting: corporate governance; training data: user harms). Filters read "All Effects of AI areas"; panels say "Effects of AI area". New shapes: cross (work), star (information ecosystem), wye (AI safety, which has no proposal yet).
- **AI governance timeline filled in (owner, 2026-11-30: "you should be doing this on your own"):** 92 events from 2016 to 2025 added to data/causality.json after checking against two published timelines of AI policy (listed under About, "Used to find records"), each with a source that states its date: national AI strategies, OECD and G20 principles, GDPR and CCPA, EO 13859 and 13960, the AI Act proposal to adoption, the Blueprint for an AI Bill of Rights, NIST AI RMF, White House commitments, lab safety frameworks, and earlier investor votes and statements on AI back to the 2019 Amazon Rekognition proposals. 20 sourced links join them to existing events.
- **Rings in Proposals only (owner, 2026-11-30):** deadline, ballot, outcome and coverage rings are about proposals, so the Connections view no longer draws them or their key.
- **Governance coverage view (owner, 2026-11-30, from the owner's brief):** Gaps in Effects of AI is now coverage.js, computed in the page from data/inventory.json (scripts/build_inventory.py, weekly, from data/instruments.json and data/proposals.json; tidy CSVs in data/inventory/ for download). A heatmap with rows = areas, least governed first (strongest tier, then shareholder proposals filed); a Strongest governance column on an ordinal red-orange to blue scale; counts for binding law, soft law, voluntary commitments and investor action, each column on its own scale; binding-law zeros hatched; "Hold to commitments" and "Thin evidence" tags; hover a cell for its instruments, select a row for all of them with provisions. Controls: jurisdiction (US, EU, UK, China, Global, Any, never summed otherwise), in force only or including adopted and proposed, and a hold-to-commitments filter. Below: engagement priorities with an angle per tier, small multiples of instruments over time, and a methodology fold. No materiality score (owner agreed: a hand score). The inventory (data/instruments.json) was researched in November 2026: 186 instruments from the AI governance map and the lab and company commitments, each with a status source, enforcement with a supporting quote (37 not recorded), who it applies to and provisions per area; 72 map events are not instruments and are listed with reasons.
- **Government bodies in the network (owner, 2026-11-30):** data/regulators.json lists the departments, regulators, legislatures and international bodies that set AI policy (with the body each sits under). Connections shows them in a "Governments and regulators" column and no longer shows policy events; Proposals shows the laws, rules and responses, each tied to the body that issued it ("issued", matched from each event's actor; courts left out).
- **Coverage by effect (owner, 2026-11-30):** an Areas | Effects switch; Effects gives one row per effect (41), each labelled with its area, sorted and counted the same way, since the gaps show inside the areas.
- **Role-play hand-off (owner, 2026-11-30, choice left to the site):** Scenario modelling gains "Role-play Plan A with independent agents": a brief built from the site's records (the ask's history at the company, its filing deadline, base rates for commitments, exclusions and refiles, the resubmission thresholds, and every actor's moves) that opens in Claude in a new tab, or can be copied. Chosen over precomputed agent panels so no model output is published on the site; the brief asks for assumptions to be marked and no advice.
- **Inventory filled in (owner, 2026-11-30):** enforcement researched for 35 more instruments (each with a quote and source; Comcast's commitment and Australia's guardrails proposal stay blank, with reasons), and 20 more instruments tagged to areas with their provisions. Shareholder-process rules (Delaware SB 21, Texas SB 29 and SB 1057, the 14a-8 rescission proposal, SLB 14M) and Omnibus I are left untagged: not about AI, or already counted through what they amend. The BIS remote-access rule of November 19, 2026 is now its own event on the AI governance map, and the Effects of AI tag points to it.
- **Tab titles (owner, 2026-11-30):** every tab opens with its name as a large heading (h2.group-title, 34px; 28px on phones), then its one-line description; view headings inside a tab stay at 22px beneath it. The Effects of AI view drops its own heading, which repeated the tab name.
- **Plan an engagement, one card (owner, 2026-12-10):** each fact shows once. The chosen investor's own record comes first, then track record, who is involved, policy and opinion, timing. The document appears only after a step is chosen. Every save button says where the work goes. The value chain chart runs the full width of the screen, like the graphs.
- **Plan an engagement, Where to focus (owner, 2026-11-29):** two rows apply the site's findings to the plan: "Support over time" (median support for this ask by year, beside all AI proposals) and "Frontier labs this company is tied to" (each lab with its tie types, from Listed companies tied to each lab).
- **Prediction board (owner, 2026-11-29):** the key on one labelled line; the Show buttons use the site's segmented style; the rules are four labelled sentences under "Rules for forecasting".
- **Prediction board, Your forecasts (owner, 2026-11-30):** the list folds away under its heading ("Your forecasts (n)", Hide/Show); the choice holds while the board redraws.
- **Prediction board refocused (owner, 2026-11-30: "the interesting thing isn't who's in charge but which proposals will get attention and which won't pass, given the political context"):** the three questions on whether Ceres names Parnassus as a lead investor are removed (no forecasts had been posted on them), and so are the Parnassus seat figures and the "Try the seat" button. Two questions are added under "The 2027 season": whether median support for AI proposals in January to June 2027 beats 2026's 7.8%, and whether a proposal asking for a frontier safety framework or dangerous-capability testing reaches a proxy statement by June 30, 2027 (both resolved by hand, with smoothed starting estimates). The remaining hand-added questions sit under "Company commitments".

- **Owner feedback, 2026-12-09:** Gaps table defaults to the 41 effects with a "Where it stands" badge (gap / investors only / law only / both) and a four-count summary. Value-chain circles are sized by market value (listed at the 8 Dec 2026 close; private labs by latest funding round, pale), and rows in each column are ordered to cut line crossings, starting from market value. Stage table counts each AI proposal once at its company's main stage (the column sums to the site's total), with an All stages row. Every Effects of AI area has an "Asks and targets" fold (`data/effect_asks.json`). Tabs renamed: About → Principles, Advocacy proposals → Proposal network, Listed companies tied to each lab → Routes to labs. Bigger masthead title, mountain moved right. Prediction board opens with a boxed warning. Footer: "Sourced throughout."
- **Value chain power (owner, 2026-12-10):** orange = sells to the company picked, blue = buys from it, each named beside the company (seller, buyer, investor, part-owned, partner). The key says so in its own first row, "Color: when you click a company", with a sample of each (owner, 2026-12-11). Black ring = share of revenue from its biggest customer. Under the chart, "Who each company answers to": biggest customer, key suppliers, shareholders' say, one row per company, sortable. This replaces the all-orange company trace; tapping a line still traces in orange.
- **Effect rows (owner, 2026-12-10):** every Effects of AI area has a row on the proposal graphs; an empty one says "No proposal on record".
- **Ask the site (owner, 2026-12-10: "a queryable search bar on this page, where you can ask it anything"):** on the Principles page, between the opening sentence and the principles. One labelled text box (44px high, control-edge line) with a blue Ask button, and nothing under it until a question is asked (the privacy line and example questions were removed by the owner, 2026-12-11). The answer opens below a hairline: its first sentence at 18px (16px on phones), what the question was "Read as", then the records behind it as hairline-separated rows (type, title, two facts, review label in the site's italic grey, "More on this record", an open button, source links). Five rows show, then "Show all". "Not in the data", "Not answered" (the search could not use a word), "Not something this site answers" and "Closest matches" (17px) head any reply that is not a direct answer. One column at every width, 80ch at most. **Since 2026-12-11** the box is one light blue band (`--accent-soft`) across the whole page with "Ask the site's data" in grey inside it; no button, Enter asks.
- **Owner feedback, 2026-12-11:** (1) An investor's own record names what it did on each proposal (filed, co-filed, supported), never "filings" for all of them; a track record says how many here and how many elsewhere. (2) The planner's first step is "Choose your mode of engagement". (3) A post opened on Map your engagement shows the whole map at normal size. (4) Scenario modelling opens on its title, one description and the plan cards; charts open and close from a card's button, and only "Test it" in the planner opens them directly. (5) The value chain key is a pop-up (`#vc-keypop`, native popover) behind a Key button, so the chart comes first; its labels do not name the colors shown beside them. (6) The Routes to labs table runs to the right edge, its column widths are shared out by content (`balance()` in pathways.js), and folds open in a full-width strip under their row (`.pw-open`).
- **Causal map labels (owner, 2026-12-10: "make sure it's all legible when you click on things"):** choosing an event labels its whole chain with full titles, 13px, wrapped on white panels that never overlap and sit nearest their own event; one that has to sit further away gets a thin line. Everything else fades, arrowheads included. The frontier labs' row is as short as the public's.
- **Profiles (owner, 2026-12-10):** Investor profiles and Research and advocacy groups use Company profiles' layout: a search box that lists every name, two filters, a count, then the chosen profile.
- **Post names (owner, 2026-12-10):** like proposals on record: "Microsoft 2026: Report on …". A plan not yet posted reads "Microsoft 2026, not posted: …".
- **After posting (owner, 2026-12-10):** Plan an engagement goes blank, with "Posted. See it on the map" at the top; the plan stays in Your plans.
- **Company filter (owner, 2026-12-10):** "Main reason covered: …" replaces "Included because …".
- **Risks of AI, one heat map (owner, 2026-12-14):** "you don't need the risks or the areas one at all." The Areas/Risks switch, the four count boxes and the small "built up over time" charts are gone. The heat map lists the 41 risks under the 7 category headings from the first tab, each heading with that category's shape mark; within a category, least governed first. One sentence beside the colour scale says what each number counts.
- **Risks of AI tabs (owner, 2026-12-14):** "Risks by category" and "Governance gaps" (renamed from "Where risks are governed" the same day: owner, "more descriptive … like gaps") use the same folder tabs as AI value chain, replacing the "Topics" and "Gaps" pill buttons.
- **Value chain chart (owner, 2026-12-14):** no visible caption above the chart; its name stays as the figure's accessible label.
- **AI governance intro (owner, 2026-12-14):** the intro starts with what the map shows and carries no counts (the region menu has them). How to read the chart (bands, arrows, heights) sits in the line just above it.
- **Stakeholder graph Key (owner, 2026-12-14):** the Key button sits beside the "Select an organization…" note, not in the graph's corner, where it covered nodes. The key itself still docks on the left when open.
- **Map your engagement (owner, 2026-12-14):** no visible heading or intro; the tab opens on your planned engagements, then the map. Selecting a plan (its name or its box) lights its dot on the map: the posted dot, or, before posting, the planned dot under Yours.
- **Chart label spacing (owner, 2026-12-14):** small wrapped labels in charts use about 1.4× line spacing (graph axis, causal map labels, lab chord, routes map, heat map headings).
- **Scenario modelling (owner, 2026-12-14):** one-line intro; "Edit plan" replaces "Open your plan", since it opens the plan in Plan an engagement to change it.
- **Scenario cards (owner, 2026-12-14):** "Next vote, estimated" replaces "Next vote", and the card says how the count is built: the starting figure, then one scenario per past gap between that kind of starting figure and the vote that followed. The figure is the site's estimate, not a forecast of one number.
- **Routes to labs steps (owner, 2026-12-14):** four short numbered lines with no boxes or circles.
- **Clicked tabs (owner, 2026-12-14):** a clicked tab shows only the selected look (blue top line); keyboard focus underlines the label instead of drawing a box.
- **Masthead (owner, 2026-12-14):** the title alone; the tagline and "SEC filings checked" line are gone (Principles says what the site is for, and every page's foot lists when each dataset was last checked). The faint foothills are 60% of their old height, about the height of the "Ask the site's data" bar, and the mesh keeps only the nine drag points on the main mountain: no foothill dots or lines.
- **Section tabs (owner, 2026-12-14):** a clicked section tab shows its underline only, no box.
- **Value chain details panel side (owner, 2026-12-15):** "if you click on things far to the right, the popups are on the left, and vice versa, so that the pop-up never covers the node." A company in the right half of the chart opens its panel on the left, and the band gives up its left edge instead of its right; a company in the left half keeps the panel on the right. The chart scrolls to its far end on the company's side. Phones keep the sheet along the bottom.

## Visual lab: portfolio overlay (2026-12-14)

Five figures under "Portfolio overlay" at the end of the Visual lab (`lab-portfolio.js`; plan docs/plans/2026-12-14-lab-portfolio-overlay.md), driven by one Holder picker (default CalPERS). Every figure keeps the lab's pattern of title, sub, note and source, and every note ends "Computed by this site, not a forecast, not advice." Marks are one solid colour each: the blue for values and strong ties, `--blue-mid` and `--blue-light` for moderate and minor ties and secondary bars, the trace orange #e8590c for the chosen holder and a traced company or lab. Small in-cell bars are SVG rects, so no inline styles. The threshold line is dashed `--ink`. The two tables use `as-cards` on phones. The chain figure scrolls sideways on phones like the other lab SVGs, with a one-line hint.


## Design review, 2026-12-16

From a design critique of the live site (plan: docs/plans/2026-12-16-design-review.md). Where the feedback offered more than one design, the choice and its reason are below.

- **Graphs: hover and click (Stakeholders, Proposals).** Hover is debounced as hover intent: a node lights after the pointer rests on it for 90 ms and stays lit for 140 ms after it leaves, so a sweep across the graph restyles nothing. A click locks the view to that node and its direct connections; every other node dims and takes no pointer events, and hovering changes nothing while the lock holds. Clicking the node again, empty space, Close or Esc returns to the full network. **This reverses the owner's 2026-11-27 decision** that a second click reaches one step further: the reviewer found the two reaches indistinguishable, and of "remove it, or surface it via a hover tooltip" removal was chosen because a tooltip would not make the second reach any easier to tell from the first. The three-state key chips are unchanged.
- **Proposals timeline.** It already played on load; the line beside the slider now says what each step adds and how to take over ("Pause, or drag the slider, to explore yourself"), and after it finishes invites the slider or a replay.
- **Value chain key.** A persistent panel on the chart's own dark canvas replaces the Key pop-up (**this reverses the owner's 2026-12-11 decision** to keep the key in a pop-up so the chart comes first; the reviewer could not see key and chart together). From 1100px it is a 256px column on the chart's left, as tall as the chart and scrolling inside if longer; from 701 to 1099px it sits above the chart; on phones it is folded above the chart. It uses the same `.leg` chips as the AI governance key.
- **Value chain tie types as filters.** The first key row lists each type of tie with its line pattern and count; each is a button that shows only that type (one at a time, as the reviewer asked: "isolate one relationship type at a time"). The other types' lines leave the chart and companies with no tie of that type fade to 28%. The lit type again, or "Show all types", restores everything. Choosing several types at once was considered and left out to keep the control to one decision.
- **Scrolling boxes inside the page.** Lenis took every wheel event for the page, so a Key pop-up, side panel or long list could not be scrolled with the wheel. `motion.js` now leaves the wheel to any box under the pointer that scrolls on its own.
- **AI governance map: orange circles.** They come from the Key: choosing a status or arrow type there marks every matching event in orange (owner, 2026-11-29), and the marks stayed after the pop-up closed with nothing to explain them. A line above the map now says what is marked and how many, with "Clear highlight"; Reset filters clears it too.
- **AI governance map: one scroll bar.** The timeline is about 3,400px wide by design (recent years get more room) and is moved with Earlier, Later, a sideways swipe, or a click or drag along the strip of years below it, so its own scroll bar is hidden and the page's is the only one. Shrinking the whole timeline to the window ("size the graph to fit") was considered and not done: 314 events in one screen overlap past reading. "Fit this chain on screen" still fits a selected chain.
- **Governance gaps heat map.** The first column is headed "Risk type". The dot beside each risk is removed (its text stays for screen readers); the vertical rule before the Investor column is removed; the table is set in two sizes instead of five.
- **Principles page.** Order (owner, 2026-12-17): the opening sentence; three boxes, Context, Asks and Your portfolio, with no numbers and their links level along the bottom; Ask the site's data as a full-width band that says what it draws on ("Ask the site's data: ...") above a white box; the four principles under the heading "Principles"; Sources and scope. The site title is bold Helvetica Neue (Arial where a computer lacks it), weight 600; it replaces DM Sans.

## Owner pass, 2026-12-17

- **Value chain key.** On the right of the chart, section titles in bold. It opens and closes from its heading ("Close ×" / "Show"). Closed, it is a thin strip above the chart, which is drawn again to fill the width. Opening a company on a wide screen folds the key by itself and fits every stage beside the company's text; the strip then says what orange and blue mean. Closing the company puts the key back.
- **Governance gaps colors.** One scale for the whole table in four steps (1, 2–4, 5–9, 10 or more), so a number is the same blue in every column. This replaces the per-column scale of 2026-12-09. Success has its own column, "Successes": the investor actions that led to a commitment or a majority vote. Less space above the first rows; on phones the column headings stand upright so all five columns fit.
- **AI governance map.** The timeline ends just after its last event. The key sits above the map instead of in a pop-up over it, with 56px line samples in the map's own blue; folded on phones.
- **Stakeholder and Proposals graphs.** Side and column labels are near-white and 13px / 12.5px (were grey, 11px). "No proposal on record" is gone.
- **Plan an engagement opens blank on every visit.** Earlier work stays in the browser and is offered as "Continue your last plan" (this narrows the 2026-12-10 decision that it reopens by itself); a refresh in the same tab keeps the plan. Hints are short enough to read in full, and grey in every box until something is chosen.
- **Scenario modelling plan cards.** One card layout: company, ask, whose plan, two labelled facts with a bar for the share of scenarios, three equal buttons. It replaces three layers of older rules that broke on wide screens.
- **Footer.** Short pages reserve 40% of the window, not a full screen, so the footer sits closer.
- **Header.** The drifting title is cut off at the header's edge.
- **Stakeholder and Proposals graph key.** A separate square-cornered box flush with the band's left edge, from its very top to its very bottom, scrolling inside. The graph fits beside it; on Proposals the risk labels move over with the graph. While it is open the corner note is hidden and its two buttons sit on the heading line; headings always stop short of the key and the corner, so no text overlaps.
- **How the data works page.** One typeface and two text sizes beside the figure: a heading and one to three short sentences per step. The finer points (what is derived, what has no page of its own) are in its Key.
- **The data is a tab.** The last section in the menu, not a separate page: the menu stays and turns dark, and the figure fills the rest of the window in black, with no page header or footer. It is the page `how-the-data-works.html` in a frame, loaded when the tab is first opened.
- **Section menu spacing.** Names are 14 to 17px by window width. They spread to the mountain's summit only while the gaps stay wide, otherwise across the full page.
- **Value chain columns.** The gap between Cloud and model platforms and Frontier labs is the widest, because most lines run there; the gaps on the right are narrower. Phones keep equal columns.
- **Routes to labs.** The numbered steps already say to choose a lab, so no second line repeats it under the buttons. The introduction says what the page does and what it shows, with no counts.
- **Governance gaps column titles.** One solid black band with white bold titles (18px; smaller and upright on phones), set apart from the group headings under it. The top row says who acted (governments, companies, investors), the second what it is. Black, because blue counts records in this table.
- **Governance gaps is two screens** (owner, 2026-12-17: "make it clear who's doing what and what the outcome is"). It opens on Successful engagement: laws in force, split by whether a regulator can impose penalties, and investor wins, split into "company agreed to act" and "won a majority vote", most achieved first. All engagement holds everything on record, whatever came of it. The single "Successes" column is gone: it counted only investor wins without saying so. The text above the table states the limits: the records do not say whether a penalty has been imposed, or whether investors helped bring about a law.
