REVIEWER: Data accuracy SCORE: 72 VERDICT: REVISE

I re-ran 63 round 1 questions, then about 280 new ones, and checked the failures below against data/ with my own scripts. The word-accounting fix works. What remains is mostly **words counted as "used" whose meaning the answer ignores**, plus grammar the neutral-word list hides ("from", "to", "or", "get", "use", "have").

**TOP FAILURES**

**1. Year ranges count only the two end years (most serious: plain false numbers).** `parse` collects the years and `inYears` matches only those listed.

| Question | Said | data/proposals.json |
|---|---|---|
| How many proposals were there from 2023 to 2025? | 33 | 51 (11 + 18 + 22) |
| AI proposals 2023-2026 | 39 | 79 |
| Average support from 2023 to 2025 | 15.5%, 32 votes | 17.2%, 47 votes |
| Which proposals passed from 2023 to 2025? | "Of 32" | Of 47 |
| Laws from 2023 to 2025 | 35 binding | 46 binding (instruments.json) |

**2. Company-to-company direction and ownership still reverse.**

*Two companies plus "shares", "hold" or "investor" goes to fund holdings (`route`, ask.js:603–604).* Each question below gets "22 holdings… The largest: Vanguard…" or similar:
- Does Microsoft own shares in OpenAI?
- Is Microsoft an investor in Anthropic?
- Does Microsoft hold shares in Mistral?
- Is Nvidia an investor in OpenAI?
- Are Amazon and Google investors in Anthropic?
- Does Google hold shares in Anthropic?

value_chain.json records an equity tie for every one of these. "Does Nvidia have shares in CoreWeave?" fails the same way; no such tie is recorded in value_chain.json.

*What a company owns is answered with who owns it.* "What holdings does Nvidia have?", "What shares does Alphabet hold?", "Which shares does Amazon own?" and "Who is invested in by Nvidia?" all list holders. Nvidia has 10 equity ties on record.

*Supply is reversed (`outward`, ask.js:433):*
- "Which companies get chips from Nvidia?", "Which companies use Nvidia chips?" and "Which companies have Nvidia as a supplier?" say SK hynix, Samsung, TSMC and Arm. Right: the 18 companies Nvidia supplies.
- "Who gets chips from Broadcom?" says TSMC. Right: Meta, Alphabet, Apple, OpenAI, Anthropic.
- "Who leases from CoreWeave?" says Nvidia and Vertiv. Right: Meta, Microsoft, OpenAI.
- "What does Nvidia lease?" and "Where does Nvidia make its chips?" list its 18 customers. value_chain_dependence.json says TSMC and Samsung make its chips.

**3. False denials.**
- **Names joined by "or" or "and" must all match.**
  - "AI laws in California and Texas" says none. Data: 7 and 4.
  - "What AI laws exist in the US and EU?" says none. Data: 61 and 25 instruments.
  - "AI laws in the EU or the UK" says none. Data: 25 and 6.
  - "Proposals on child safety or misinformation" says none. Data: 5 and 6.
  - "AI proposals on water or privacy" says none. Data: 3 and 13.
  - "Proposals by As You Sow or NLPC" says none. Data: 8 and 9.
  - "Laws on deepfakes or child safety" is given as an answer, but counts only laws covering both.
- **"Is the Colorado AI Act in force?"** says no law on record in Colorado. instruments.json has SB 24-205 (withdrawn) and SB 26-189 (adopted, not yet in force). "Colorado's AI law" works; "AI Act" demands that text in the law's name (ask.js:475).
- **"Which laws take effect in 2027?" and "Which laws apply from 2027?"** say none. The notes record SB 26-189 applying mostly from January 1, 2027, and EU AI Act Annex III rules from December 2, 2027.
- **"Who does OpenAI lease compute from?"** says none. Data: five providers. **"Who does Meta lease from?"** says none. Data: Digital Realty.

**OTHER WRONG DIRECT ANSWERS**
- **Meaning inverted:** "Has Meta ever lost a vote?", "Which proposals did Meta lose?", "Did Amazon lose any AI votes?" and "Has Apple ever lost an AI vote?" say "12 (10, 3) did not pass". Those are management wins. "Did Meta win the vote?", "Did Amazon win?" and "Did Google win its vote?" say "No".
- **"Is Rule 14a-8 in force?", "Is Rule 14a-8 still in effect?", "What is Rule 14a-8?", "Has Rule 14a-8 been repealed?"** lead with "1 binding law or rule on record: 1 proposed and not law". That reads as if the existing rule is only proposed. The record is the proposed *rescission*.
- **"How much of the vote does BlackRock have at Nvidia?" / "How many votes…"** say "1 AI proposal: 1 split". companies.json says 7.4%.
- **"Do people trust AI?", "Do Americans support AI?", "Are Americans worried about AI?"** lead with a data-center water poll. No poll on record asks about trust in AI generally.
- **"What is the latest AI law?", "Latest AI law in the US", "latest AI regulation in China"** give all 88, 44 and 15, naming none as latest.
- **"When was the Amazon proposal filed?", "When was the Netflix proposal submitted?", "Where was the Meta vote held?"** give counts or results, never saying the date or place is missing.
- **"Did Meta support the child safety proposal?", "Does Apple support AI proposals?"** give shareholder results as if they were the company's position.
- **"Who passed / proposed the EU AI Act?", "Who does it apply to?", "Who regulates AI in the US?"** give status or law counts.
- **"Who owns DeepMind?", "Who owns Instagram?"** give Vanguard, not Alphabet or Meta.
- **Smaller:** "How many shareholders does Apple have?" (21 tracked holdings), "How many people work at BlackRock?" (3, caveated), "Who runs BlackRock?" (stewardship staff).

**ROUND 1 FAILURES**
- **Fixed as asked:** every one I re-ran. It now answers correctly or declines safely. That includes most votes against, laws by status, Calvert and Praxis votes, EU AI Act date, founders and deadlines. New wordings for dual class and eligibility ("How do I file") also hold.
- **Only the tested wording fixed:** ownership direction, buying and supply direction, Rule 14a-8.

**TOP IMPROVEMENTS**
1. Treat "from/to" or a dash between years as a range. Treat "or", and "and" between places, subjects or filers, as a union, or refuse.
2. With two companies, check equity ties before holdings. Where direction rests on "get", "use", "have" or "lease… from", give closest matches.
3. Stop counting "latest", "lost/win" beside a company, "trust", "when/where" and "support" with a company as subject as used unless the answer acts on them.

**CONTENT RULES: PASS.** Vote, investment, forecast and coordination questions were declined. Review labels appeared, and the rescission is described as proposed. Caution: the Rule 14a-8 lead sentence misdescribes the existing rule; fix it before any demo.
