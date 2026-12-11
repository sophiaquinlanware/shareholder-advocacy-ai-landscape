# Ask the site: a question bar on the Principles page

Status: **the owner chose C, "Browser now, AI later", on 2026-12-10.** Stage 1 (A, browser only) is built: `ask.js` finds the records and words the answer, `ask-view.js` draws it, tests in `tests/ask.spec.js`. Stage 2 (an AI model writes the answer from the same records) is not started and needs the owner's go-ahead, a spending limit and a key they enter themselves.

Owner's words (2026-12-10): "make a queryable search bar on this page, where you can ask it anything and it pulls from the data pool to give you answers." The owner then sent a screenshot of the Principles page as the page meant.

## Where it goes

Between the opening sentence ("This site maps who holds power...") and the four numbered principles. One text box with an Ask button, a few example questions under it, and the answer opening directly below. This round adds one component; it changes no colours or type.

## What exists today

- `quicksearch.js` (the header's Search button, Cmd+K) matches **names** only: companies, investors, people, labs and views. It cannot answer a question. It stays as it is.
- The page already loads nearly all the data into the browser on every visit (`app.js:21`, shared as `window.DATA`). So a search in the browser needs **no separate index and almost no extra download**: only `instruments.json` (laws, 108 KB compressed) and `commitments.json` (5 KB), fetched when someone first asks.
- Ways to open a record on the site already exist: `openCompany`, `focusNetworkNode`, `czOpen` (governance timeline), `filterFeedCompany`, `showTab`.

## Can the data answer the example questions?

| Question | In the data? | What the answer must also say |
|---|---|---|
| Which AI proposals got the most support? | Yes. 68 of 79 proposals have a support figure; the highest is 53.61% (Tesla, 2025). | Tesla's own rule counts abstentions as against, which gives 43.25%. At companies with dual-class shares (Alphabet, Meta) the figure is voting power. |
| Who has filed at Alphabet? | Yes, 20 proposals from 2023 to 2026, with filers. | Some filings say only "and co-filers", and one filer is recorded as unverified. Neither may be filled in. |
| What laws cover deepfakes? | Yes, but a plain word match is too loose: it also returns broad strategies that mention the subject once. | Laws in force, adopted and proposed must be kept apart. Investor proposals sit in the same file and are not laws. |
| How much of CoreWeave's revenue comes from Microsoft? | Yes: about 67% in 2025. | The share has since fallen: the top customer, unnamed, was about 30% in the quarter to September 2026. The row is not yet reviewed. |

Records not yet reviewed by a person include all 62 reliance rows, 375 of 414 fund votes and all 194 stakeholder ties. Those labels have to travel with every answer.

## The three approaches

### A. A search that runs in the visitor's browser (recommended)

It recognizes the kinds of question people ask (most support, who filed, how many, which laws, how much revenue, who holds the votes, when is the deadline, how did a fund vote, who works there) and the names in them, then works the answer out from the records. If a question fits no known kind, it shows the closest matching records and says it has no direct answer.

- **Cost:** nothing, ever.
- **Privacy:** the question never leaves the visitor's computer.
- **Setup by the owner:** none.
- **Accuracy:** each sentence is filled in from a record, so it cannot invent a fact. It can misread a question, so it always says how it read it.
- **Limit:** it does not hold a conversation, and an unusual or many-part question gets records rather than a written answer.

### B. An AI model writes the answer

The site finds matching records, sends them with the question to a small server (a Supabase Edge Function in the existing `prediction-board` project), and a Claude model writes a short answer from those records only.

- **Cost per answer** (estimate, not measured: about 8,000 tokens read and 800 written; a token is roughly three quarters of a word):

  | Model | Price per million tokens, read / written | One answer | 1,000 answers |
  |---|---|---|---|
  | Claude Opus 5.5 (most capable of these) | $4 / $20 | about 5 cents | about $48 |
  | Claude Sonnet 5.5 | $2 / $10 | about 2.4 cents | about $24 |
  | Claude Haiku 5.5 (cheapest) | $0.10 / $0.50 | about 0.1 cents | about $1.20 |

  Supabase's free plan includes 500,000 function calls a month, but it pauses a free project after a week without activity, which would stop the AI answers.
- **Privacy:** each question goes to Supabase and Anthropic. The page must say so before someone asks, since this audience may type confidential plans.
- **Setup by the owner, about 20 minutes:** (1) open a Claude Console account and buy credits (minimum $5); (2) set a monthly spend limit there, after which answers stop until the next month; (3) create a key and paste it into Supabase's secrets page yourself. No session ever sees or handles the key.
- **Accuracy:** it handles far more phrasings, but it can misstate a record. It needs a check that every figure in the answer appears in the records sent, plus limits per visitor so one person cannot use up the budget.
- **Limit:** if the server or the budget is down, there is no answer unless A exists too.

### C. Staged: A now, B later on top of it

A is built so that its record-finding step is separate from its answer-writing step. B would reuse the first and replace only the second, and A would remain the fallback.

- Same cost and privacy as A until the owner turns B on.

## Recommendation

**C: build A now, and decide on B after seeing which questions A cannot answer.** It costs nothing, cannot invent facts, and has no server that could fail during the demo on 2026-12-11. B needs an account, a key and spending limits, which should not be rushed the night before.

## Rules every answer follows (any approach)

1. Shows the records it used, each with its source link and an "Open on the site" button.
2. Carries "not yet reviewed", "source pending" and "proposed" labels from the record.
3. Says plainly "The site's data does not answer this" when it doesn't, and never guesses.
4. Declines how-should-I-vote, buy-or-sell and what-will-happen questions with one plain sentence, and offers the past record instead.
5. Never suggests that investors are coordinating. "Filed together" is said only where a filing says so.
6. Marks any count or ranking as worked out by this site from its records.

## Tasks once approved (for A or C)

1. `ask.js` (new): read the question, find records, write the answer, show it. One section in `index.html`, one script tag, one block at the end of `styles.css`. No edits to the files another session is changing.
2. `tests/ask.spec.js` (new): the questions below, each expected answer worked out from `data/` by the test rather than typed in, so the weekly data update does not break it. Plus keyboard, 390 px and 1440 px checks.
3. Plan and result reviews (AGENTS.md rule 28): data accuracy, UX and content, accessibility, visual design.
4. `npm run check`, then DESIGN.md, SOURCES.md and STATE.md, merge, confirm live.

## Test questions

Answerable: (1) Which AI proposals got the most support? (2) Who has filed at Alphabet? (3) What laws cover deepfakes? (4) How much of CoreWeave's revenue comes from Microsoft? (5) How many AI proposals were filed in 2026? (6) Which proposals were withdrawn? (7) Has any AI proposal passed? (8) What has Trillium filed? (9) How did Vanguard vote at Meta? (10) Who controls the votes at Meta? (11) When is the filing deadline at Microsoft? (12) Which votes are coming up? (13) Who leads stewardship at Parnassus? (14) Who supplies Nvidia's chips? (15) Can shareholders file at OpenAI? (16) Which commitments were kept? (17) Does BlackRock own Amazon?

Not answerable, or to be declined: (18) How should I vote at Alphabet? (19) Should I buy Nvidia stock? (20) Will the Microsoft proposal pass? (21) What is Sundar Pichai's salary? (22) What is the weather today?

## Sources for prices and limits (read 2026-12-10)

- https://platform.claude.com/docs/en/about-claude/pricing
- https://platform.claude.com/docs/en/api/rate-limits
- https://supabase.com/pricing
