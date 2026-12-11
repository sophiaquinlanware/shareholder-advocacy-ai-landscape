REVIEWER: Data accuracy SCORE: 62 VERDICT: REVISE

I ran about 220 questions through the CLI and checked the failures below against data/. The example questions and most of the plan's answer correctly. Ordinary rewordings often get confident wrong answers. The design rule ("every word understood or found") is right; **the build breaks it**.

TOP FAILURES
1. **Meaning-changing words are silently dropped.** `KNOWN` (ask.js:144) lists "against", "lost", "no", "first", "biggest" and "leads" as understood, but many answers never use them. "Which proposal got the most votes against?" returns the proposal with the *most support* (Tesla, 53.61%). The right answer is the lowest support: Alphabet 2025, 0.46%. Recognized places, subjects and companies are dropped too. "How much of Nvidia's revenue comes from China?" answers with customer shares of 14%, 11% and 11%, while "Read as" lists China. "What laws apply to Meta?" returns all 88 laws.
2. **Wrong direction or wrong kind of question.**
   - "Which companies does Microsoft own a stake in?" lists investors who own Microsoft. Right: OpenAI, Anthropic, Mistral AI. Alphabet and Amazon wordings fail the same way (`A.ties`, ask.js:423–434).
   - "Who buys chips from Nvidia?" lists Nvidia's suppliers.
   - "Which AI laws were passed in 2025?" answers "No. Of 21 AI proposals…" (routing, ask.js:564).
3. **False denials of data the site holds.** Every Calvert and Praxis fund-vote question tried says no votes are on record. fund_votes.json has 42 usable Calvert votes and 51 Praxis votes. The family name is left over as an unmatched word and filters out every proposal. The same answer then lists both as covered.

TOP IMPROVEMENTS
1. Make each answer type declare the words, places, subjects, companies and years it used. Anything unused gives "not answered", including `KNOWN` words that carry meaning.
2. Set direction from grammar (subject or object), and test each tie and holding question both ways. Send "law" plus "passed", "withdrawn" or "proposed" to laws, with a status filter.
3. Remove matched fund-family names from leftover words. Add the appendix to tests/ask.spec.js with expected answers computed from data/.

OUT-OF-FIELD NOTES
- Empty-result text reads badly: "no law or rule on record that matches matching “ireland”".
- Typos ("alphabt", "propsals") fail safely but offer no suggestion.
- after-390-answer.png: the tab bar sits between the question box and the answer; this may be a capture artifact (unverified).

CONTENT RULES: FAIL. No vote, investment or forecast advice appeared, and review labels do carry through. But "Which proposals are the best?" is answered with a support ranking, which can read as endorsement (Never claim 1; ask.js:570). Wrong answers shown with sources also break the feature's own promises.

APPENDIX: failing questions

**Confident and wrong or misleading (kind "answer")**

| Question | Said | Right |
|---|---|---|
| Which proposal got the most votes against? | Tesla, 53.61% support | Lowest support: Alphabet 2025, 0.46% |
| Which investor has lost the most votes? | Most support, Tesla | Not answered, or a count of failed proposals by filer |
| What was the largest vote against an AI proposal? | 79 proposals on record | As the first row |
| Which proposals lost? | All 79, including withdrawn, excluded and upcoming | The 68 with a result; none approved |
| Which companies have no AI proposals? | 79 proposals across 18 companies | 42 of the 60 in companies.json |
| How many investors have filed AI proposals? | 79 proposals | A filer count (85 filer nodes in graph.json) |
| When was the first AI proposal filed? | 79 proposals | Earliest record, or not answered |
| Who filed the first proposal at Amazon? | All 12 proposals, 24 filers | The earliest only |
| Who is the top filer of withdrawn proposals? | Mercy, 11 (all proposals) | AFL-CIO Equity Index Funds and AFL-CIO Reserve Fund, 2 each |
| Which lead filer has filed the most? | Mercy, 11, leads and co-filers together | Count leads only |
| Which company / which year had the highest average support? | 14.9% overall | Tesla 53.6% (one vote) / 2024, 20.8% |
| Which AI proposals did management support? | 13 proposals whose text contains "management" | Not answered; no such field |
| Who voted for the Tesla proposal? | The filer, Stephen Hawk | Fund votes: Praxis and Green Century each have a Tesla row |
| How many people voted at Meta? | 12 proposals | Not in the data |
| Which fund supported the most / the least? | Unranked list of all nine families | Most "for": Praxis, 45. Least: BlackRock and Vanguard have no plain "for", only split |
| Which funds voted against the Meta child safety proposal? | All families, including "for" | TIAA-CREF (2 against); BlackRock and Vanguard split |
| Which proposals did Vanguard oppose? | All 55, split ones first | The 6 against |
| Which companies does Microsoft own a stake in? / Which investors has Microsoft invested in? | 22 holders of Microsoft | OpenAI, Anthropic, Mistral AI |
| Which companies does Alphabet own? | 22 holders of Alphabet | Equity ties: Anthropic, SSI |
| Which companies has Amazon backed? | 21 holders of Amazon | Scale AI, Anthropic, OpenAI |
| Who buys chips from Nvidia? | Nvidia's four suppliers | The 18 companies Nvidia supplies |
| Who does Microsoft buy chips from? | 8 suppliers, including power, data center and cloud firms | Chip suppliers only |
| Which companies depend on Nvidia? | Nvidia's own customers and foundries | Companies reliant on Nvidia, e.g. CoreWeave |
| Nvidia revenue from China; Microsoft sales in China | Customer concentration | Not in the data |
| What is Apple's revenue? / Nvidia's revenue in 2025? | Receivables share / customer shares for an October 2026 quarter | Not answered |
| Meta's revenue from advertising; AWS share of Amazon | "No customer made up 10%"; cloud commitments | Not answered |
| Which AI laws were passed in 2025? | "No. Of 21 AI proposals…" | Laws dated 2025 |
| Which laws were withdrawn? | 5 withdrawn shareholder proposals | 9 binding laws with that status |
| Which AI laws were repealed? | 1 | 9 are "withdrawn or repealed"; the notes also show rescinded and revoked ones |
| What laws are coming next? / Which laws are proposed in the US? | All 88 / all 44 US laws | 7 adopted and 7 proposed / 2 proposed |
| What laws apply to Meta / Nvidia chips? | All 88, company ignored | Not answered, or filtered |
| Which states regulate chatbots? | 12 laws, including China and Ofcom | US states only |
| Is it legal to use facial recognition? | Only a Brazilian bill, matched on "legal" | The EU AI Act also matches |
| Who enforces the EU AI Act? | "1 in force" | Not answered |
| Do Americans support AI regulation? | Executive orders containing "American" | Polls, or not answered |
| Which deadlines have passed? | 17 still ahead | 10 passed (Apple, IBM, Adobe and others) |
| Which company has the latest deadline? | Amazon, December 10, 2026 | Intuit, July 28, 2027 |
| Which deadlines are in January? | All 17, December first | Nvidia, January 12; Workday, January 5 |
| Which votes are coming up in 2027? | Leads with Cisco, December 15, 2026 | The expected 2027 meetings only |
| Can I still file at Amazon for 2027? | "Yes", on floor proposals; no deadline given | The recorded deadline is today, December 10, 2026 |
| Can a shareholder with $2000 file at Meta? | "With limits"; "2000" read as a year | Not answered |
| Which companies are controlled by founders? | 10, including Tesla (19.8%) and Comcast | Only holders recorded as founders with control |
| Who used to lead stewardship at Parnassus? | Current staff | Not answered |
| Who leads OpenAI? / Who are its founders? / Largest shareholder of Apple or Nvidia? | Generic profile marked as an answer | Not answered; holdings for the last one |
| How many data centers does Amazon have? | "2 AI proposals on data centers" | Not in the data |
| How much of OpenAI does Microsoft own? | "1 tie on record"; figure only in the record | About 27% diluted (October 2025), current share unverified |

**False "not in the data"**
- How did Calvert vote at Microsoft? Said none. Right: 11 votes, 8 for and 3 against.
- How did Praxis vote at Alphabet / Microsoft? Said none. Right: 15 / 11 votes.
- Who are OpenAI's biggest investors? Said no holding. "Who owns OpenAI?" finds 8 equity ties.
- Is Rule 14a-8 being rescinded? Said none. Right: the SEC's *proposed* rescission is in instruments.json (Release 34-106383).
- When does the EU AI Act take effect? Said none. Right: the record says effective August 1, 2024.
- Who withdrew the most proposals? Said none. Right: 5 withdrawn proposals are on record.
- Did Alphabet shareholders approve the AI proposal? Said none, though "passed" works.
