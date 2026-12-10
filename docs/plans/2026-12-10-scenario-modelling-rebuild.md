# Scenario modelling rebuilt: test a plan you already made

Date: 2026-12-10. Section: Plan and test › Scenario modelling (`#simulate`). Round type: structure and wording (no colour or type change).

## The owner's words (2026-12-10)

- "Remake the scenario testing site to be purely a place to test the likelihood of your engagement that you made into passing."
- "There should be a list, kind of mirroring how the Prediction board looks, of the proposals or engagements you have planned. You choose which one you want a scenario model for, and it takes you through the modelling process, clearly linked to your plan."
- "Right now it looks like the user has to recreate a plan inside Scenario modelling (the Plan A company/ask/season form, Add a plan to compare). They should just model the plans they already made in Plan an engagement, so that form is not needed."
- "The 'Support over time' fan chart doesn't really show anything. Think differently: what would an investor want to know when engaging, how can that be found out with data, and how is that data modelled."
- "Do the agent simulation: a set of agents that each take the persona of a different actor in the scenario (proponent, target company board/management, fund families such as BlackRock and Vanguard, proxy advisors, co-filers, the frontier lab) and see what they might say to each other."
- "Look at UChicago's Knowledge Lab and see how they make these kinds of prediction sites."

## What exists today

- `sim.js` (782 lines): an agent-based model of filers, companies, the SEC resubmission rule and fund families (`setup`, `runAsk`, `simulate`, lines 64–274), drawn as a Plan A/B/C form (`drawPlans`, line 365), an "Actors and their strategy sets" panel (`SEATS`, line 405), an Assumptions form (`drawSettings`, line 514), result cards, the "Support over time" fan chart (`drawChart`, line 616), "The field, season by season" (`drawField`, line 697), a one-run log, and a ranking of every company and ask (`sweep`, line 279). One role-play brief for Plan A (`roleplayBrief`, line 440).
- Plans are not saved as a list anywhere. `planner.js` keeps the current plan in the address (`?plan=co~ask~org`) and in sessionStorage (`planner-plan-v1`, line 511); localStorage holds only the outreach shortlist (`planner-shortlist-v1`) and logged forecasts (`planner-forecasts-v1`, planner-tools.js line 18). The link "Next: test this plan over time" (planner.js line 638) opens `#simulate` with the plan in the address.
- `data/forecast.json` (scripts/build_forecast.py) already has the planner's support range with a strict backtest (16 of 29 past votes inside the middle band).
- The Prediction board (`board.js`) lists questions as cards (`.bd-card`) with "Your forecasts" on top.

## The questions an investor asks before filing, the data that answers each, and the model

| # | Question | Data on this site | Model | Test or stated limit |
|---|---|---|---|---|
| 1 | Would the vote clear the resubmission bar (5%, 15%, 25%), so we can file again? | `forecast.json` (proposals.json votes, critical filers left out) | The planner's rule: start from the last vote here (refile) or the ask's median elsewhere (first filing), then apply every past miss of the same rule. Each miss is one dot (a quantile dot plot); the share of dots at or above a bar is the chance. | New in build_forecast.py: every 2025–2026 vote scored with earlier seasons' misses only, Brier score against a naive rule (share of earlier votes above the bar). 29 cases: the rule beats the naive rule at 15% (0.167 vs 0.313) and 25% (0.055 vs 0.087) and does worse at 5% (0.277 vs 0.225). Shown on the page. |
| 2 | What did this ask get at other companies? | `forecast.json` `by_season` (8-K results) | None: the record, one dot per vote, this company marked. | Record; n stated. |
| 3 | How did the big fund families vote on this ask, and how much of the company do they hold? | `fund_votes.json` (Form N-PX), `holdings.json` (13F stakes over shares outstanding) | Arithmetic only: shares held by families with a FOR record on this ask. | N-PX covers named funds (iShares, Vanguard index trusts), 13F the whole manager; matches not yet reviewed are marked. Not a prediction of their next vote. |
| 4 | How likely is a company commitment (and withdrawal), or an exclusion, and are commitments kept? | `sim_params.json` estimates (proposals.json outcomes), `commitments.json` | Rates as k of n, first filings and refiles apart; the 2026 exclusion rate (first season without SEC staff review). | Too rare to backtest (3 commitments, 3 exclusions); stated. |
| 5 | If we keep filing, where does it end within three seasons, and what does leading a coalition change? | `sim_params.json` | The existing agent-based model (refile, resubmission rule, exclusion, commitment, support carried forward), run 400 times for this plan only, with and without leading a coalition (×1.33, Dimson, Karakaş and Li). Drawn as stacked shares of runs per season: committed, blocked by the bar, excluded, went to a vote. | The model's held-out test (rates fitted on 2023–2025, checked on 2026) shown; the coalition effect is a study's figure applied as an assumption. |

The fan chart, the Plan A/B/C form, "Add a plan to compare", the Assumptions form, the actors' strategy panel, "The field, season by season", the one-run log and the company-and-ask ranking are removed: none tests a plan the user made.

## Agent role-play

One brief per actor (proponent, company board and management, BlackRock, Vanguard, proxy advisors, co-filers, the frontier lab the company reaches), each holding only the facts that actor would see on this site for the chosen plan, plus a round-table brief that asks Claude to run the actors as separate agents through one season and report what each says to the others. "Open in Claude" opens claude.ai with the brief (no key on the site); "Copy" copies it. A pasted-back transcript is kept in this browser only and shown under "Written by Claude from the brief: not data, not checked by this site".

## What to borrow from Knowledge Lab

Knowledge Lab (James Evans, University of Chicago) publishes papers, not a public prediction tool: its site lists no interactive dashboards or demos. What its papers say about building and showing predictions and simulations, and what this page takes from each:

1. **LLM simulations are for pilots, not results.** Anthis, Kozlowski, Evans, Bernstein and others (ICML 2025 position paper, https://arxiv.org/html/2504.02234v2) say LLM-simulated subjects are ready for pilot and exploratory work, not complete studies. *Here:* the role-play is labelled exploratory. It surfaces arguments and objections and is never a vote prediction or data.
2. **Name the failure modes beside the agents.** The same paper lists five challenges: too little diversity, bias, sycophancy, alien reasoning and weak generalization. Kozlowski and Evans, "Simulating Subjects" (Sociological Methods & Research 2025, https://econpapers.repec.org/RePEc:sae:somere:v:54:y:2025:i:3:p:1017-1073), adds atemporality: a frozen model doesn't know this proxy season. *Here:* a short limits line sits under the role-play, and each brief gives the date and tells Claude the facts end there.
3. **Rich, real context for each persona, not a one-line label.** The position paper recommends context-rich prompts over bare demographic labels. *Here:* each actor's brief carries that actor's own records from this site (BlackRock's Form N-PX votes on this ask and its 13F stake, for example), not "you are BlackRock".
4. **Bridge agents that wouldn't normally talk.** Lai, Evans and others (https://arxiv.org/html/2402.12590v1) found that agents left alone formed small, tight circles and their conversation grew less varied. Only a "bridged" group that paired distant agents produced more varied output. *Here:* the round-table brief requires at least one exchange between actors that rarely meet: the frontier lab with the co-filers, and the proxy advisor with the company.
5. **Test on held-out seasons, and give each test separately.** The position paper and Kim and Lee (https://arxiv.org/abs/2305.09620; filling in past survey years scored AUC 0.86, never-asked questions 0.73) both report accuracy per task and separate "fits the past" from "new cases". AUC is a 0-to-1 score of how well a model ranks outcomes, where 0.5 is chance. *Here:* question 1 reports its backtest for each bar on its own, including the bar where it does worse than the naive rule. It shows refiles and first filings apart, and a first filing (a new kind of case here) gets a weaker-confidence note.
6. **Name the baseline and say what the model adds.** Sourati and Evans (Nature Human Behaviour 2023; preprint https://arxiv.org/abs/2104.05188v1) report gains over a baseline, not bare accuracy. *Here:* every chance is shown beside its naive baseline (the share of earlier votes above the bar).

Not verified: how Sourati and Evans split their training and future data, and the "400%" figure in their published abstract. Neither is used.

## Tasks and files

1. `plans.js` (new, small): saved plans in localStorage (`planner-plans-v1`): list, add, remove. Script tag in index.html.
2. `planner.js`: "Save to your plans" in Save or share; the next link becomes "Test this plan" and saves the plan.
3. `scripts/build_forecast.py`, `data/forecast.json`: the bar backtest.
4. `sim.js`: rewritten around the list and the five questions; engine kept.
5. `styles.css`: list cards (mirroring `.bd-card`), dot plot, bars; old `.sim-*` rules for removed parts deleted. DESIGN.md: one line under Components.
6. Tests: `tests/sim.spec.js` rewritten; the two simulator tests in `tests/tools.spec.js` and `tests/campaigns.spec.js` removed or moved.

Checked by `npm run check` and by eye at 1440 and 390 px.
