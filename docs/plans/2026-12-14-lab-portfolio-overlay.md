# Visual lab: portfolio overlay (2026-12-14)

Owner's brief, through the session that started this one: add Visual lab figures that show "the different layers of data and scope" the foundation CIO raised in the owner's call with him, so the owner can show him the section and point to it. Think "like an expert data scientist who is also an investor": map the whole portfolio effect, meaning a holder's companies, their value, their place in the AI value chain, the externalities along it, and where a holder can exert influence given what it owns.

Source for the CIO's points: the owner's Granola AI summary of the call on 11 December 2026. The transcript could not be read (Granola's free plan), so anything said but missing from the summary is missed here too. Following STATE.md, the notes stay in Granola and nobody is named in the repo or on the site. The earlier session that worked on this call built **Map your portfolio** (`portfolio.js`, pasted tickers on the value chain map). These figures add the dollar-weighted, holder-by-holder view from 13F data.

## The CIO's points, and the figure that answers each

| # | The CIO's point (call summary) | Figure (`#lab-…`) |
|---|---|---|
| 1 | A three-layer framework for each theme: context (trends, relationships, macro forces), framework (what advocates and nonprofits say investors should do), portfolio overlay | **Three layers by Risks of AI area** (`lab-layers`): one row per area; context = evidence and binding rules on record, framework = formal, recurring shareholder and lab safety asks, overlay = share of the holder's chain dollars at companies where an AI proposal in that area was filed. The whole section is framed as these three layers. |
| 2 | Move past binary in/out impact judgments to system-level portfolio thinking | **How much of each holder sits in the chain** (`lab-reach`): 16% to 43% of every tracked holder's reported US equity sits in just 28 chain companies, so "in or out" doesn't describe anyone. |
| 3 | Inadvertent exposure is common (robotics bleeding into defense) | **Positions and the labs they are tied to** (`lab-chain`): look-through from each position to the frontier labs its company owns, supplies or hosts. For example, Trillium holds no frontier-lab company as a main role, yet 73% of its chain dollars sit in companies tied to Anthropic and 90% in companies tied to OpenAI. |
| 4 | Defensive strategy: keep total exposure to a trajectory under a ceiling (e.g. 5%) | `lab-reach` threshold slider (default 5%), with the count of holders above it. |
| 5 | Divestment from AI is near-impossible, the chain is so pervasive | `lab-reach` (every holder is above 5%) and `lab-chain` (the lab tie reaches through chips, cloud and consumer companies). |
| 6 | Policy drives most change; investor leverage is indirect | `lab-layers` puts binding rules next to the asks and the holder's proposals; `lab-levers` shows where outside votes can decide (dispersed control) and where they can only signal (founder control, narrowing routes). |
| 7 | Where a holder can act, given what it owns | **What the records show about its say** (`lab-levers`): per position, its stake as a share of the company and its rank among tracked holders, proposal route and voting control, AI proposals and support, labs tied, next filing deadline, and its own funds' N-PX votes where the site has them (BlackRock iShares, Vanguard, Parnassus). |
| 8 | Externalities along the chain (and the lean-in case: water funds against data-center water risk) | **Ownership share of reported footprint** (`lab-footprint`): company-reported electricity, water and scope 1+2 emissions times the holder's share of the company. New data: `data/lab_footprint.json` (9 companies, a quote per figure). |
| 9 | Monitor the portfolio against systems over time | Not built: holdings are one quarter (Q3 2026). Each figure says so. Building it needs past 13F quarters. |
| 10 | Anthropic has little formal engagement data; use news and earnings calls | Already on the site (Routes to labs, `data/lab_engagement.json`); not repeated here. |
| 11 | Offered the foundation's private-market data | Not used. The overlay is built so another holder's positions could be added as one more entry in `holders`. |

## Options weighed

- Kept: the five figures above, all built from `data/` by `scripts/build_lab_portfolio.py` into `data/lab_portfolio.json`, plus the hand-researched footprint file.
- Dropped: a Sankey with dollars split across labs, because a company tied to five labs would have to split its value by an invented rule. The look-through shows reach (non-exclusive) instead, and says so.
- Dropped: a single "leverage score" per company, because it would read as a recommendation (PRODUCT.md "Never claim") and its weights would be made up. The levers table lists the record and says it does not rank where to engage.
- Dropped: exposure-weighted "externality intensity" by tier, because the site has no per-company magnitude except the nine reported footprints, and tier averages would be invented.
- Not possible yet: change over time, solutions ("lean-in") holdings, and private markets.

## Method and limits (as stated on the figures)

- Holdings: the latest 13F, or Norges Bank's own list (all markets, so a larger base). Listed US equity only.
- Stage: each company's main tier in `companies.json`. Lab ties and 1–3 strengths: `pathways.json`.
- Proposals: `proposals.json`, ESG-critical filings (`sim_params.json` `critical_ids`) left out, as elsewhere on the site.
- Footprint: equity-share attribution (ownership % × the company's own reported total). This is not PCAF's enterprise-value method, and it leaves out scope 3. Units are converted to MWh, megalitres and tonnes, with the conversion factors in the file. Companies count differently, so rows are never summed.
- Every computing figure says "Computed by this site, not a forecast, not advice."

## Files

`lab-portfolio.js` (new), `lab.js` (table of contents, hook, shared helpers), `index.html` (script tag), `styles.css` (lab-port rules), `scripts/build_lab_portfolio.py` (new), `data/lab_portfolio.json` and `data/lab_footprint.json` (new), `.github/workflows/refresh.yml` (one line: rebuild weekly after `build_lab.py`), `tests/lab-portfolio.spec.js` (new), SOURCES.md, DESIGN.md.

## Not done

The independent plan and result reviews (AGENTS.md rule 27) did not run in this session, and nobody has reviewed the footprint figures yet. Their quotes were checked against the source text by script.
