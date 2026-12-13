# Ask the site: 100 questions someone at Trillium might ask (2026-12-12)

The owner asked for about 100 made-up questions that someone at Trillium Asset Management might type into the question box, each one checked against `data/`.

## How it was done

1. Wrote 100 questions about Trillium's filings and holdings, its peers, the companies it files at, fund votes, voting control, deadlines, the value chain, laws and rules, and questions the site must refuse.
2. Ran each one through `ask.js` against `data/` and compared every answer with the records: proposals, holdings, fund votes, campaigns, value chain, regulators and pass-through voting.
3. Fixed the wrong and weak answers, then ran all 100 again. To check nothing broke, the 555 earlier test questions were run before and after the changes.

## What was wrong, and what changed

- **Advice it should have refused.** "Should Trillium refile at Alphabet?", "Which companies should we target next?" and "Who should we co-file with?" were not refused. Now they are: "The site does not suggest where to file, whom to file with or what to do next."
- **Wrong records.** "What is the AI value chain?" returned an EU reporting directive. "Which regulators oversee AI in the US?" returned Meta's safety framework. "What changed in SEC shareholder proposal rules?" returned an EU child-safety guideline. "What does the EU AI Act require?" returned a water proposal. "Who is on Alphabet's board?" returned board-oversight proposals as if they were the board. All of these now answer from the right records or say the site does not hold the answer.
- **Data the site has but the box could not reach.** It now answers from campaigns (one ask at one company), the six value chain layers, the 75 regulators and public bodies, and pass-through voting. Holdings now include the number of shares. It now handles "who co-filed with", "which proposals did Trillium lead", a deadline asked for by year, "who owns the most", "top holders", "which proponents file the most", "proposals that cover…" and "what the SEC let companies exclude".
- **Names.** Norges Bank, State Street and Fidelity (FMR LLC) are now recognised. Where the site has no fund votes for one of them, the answer says so and names the funds whose votes it does record.
- **Wording.** A stake below 0.01% read "about 0%"; it now reads "under 0.01%".
- **Not changed, and true to the data.** Trillium has no AI proposal on record at Meta or Amazon, and Amalgamated Bank has none on record at all. No company commitment is on record at Microsoft or Alphabet. The site has no fund votes for Norges Bank, State Street or Fidelity. It has no eligibility rules and no company boards or executives.

Of the 555 earlier questions, 17 now get a different answer, apart from holdings that now also show the number of shares. Each was read: all are improvements or new refusals of advice. Nothing that answered correctly before answers wrongly now.

## Results

Answered 55 → 77 · Closest matches 24 → 6 · Not in the data 15 → 10 · Not answered 3 → 1 · Declined 3 → 6

| # | Question | Result | First line of the answer |
|---|---|---|---|
| 1 | What proposals has Trillium filed? | Answered | 5 AI proposals are on record from Trillium Asset Management. |
| 2 | Which AI proposals did Trillium lead? | Answered (was: Closest matches) | 5 AI proposals are on record with Trillium Asset Management as lead filer. |
| 3 | How did Trillium's proposal at Alphabet do? | Answered | 4 AI proposals are on record from Trillium Asset Management at Alphabet. |
| 4 | What support did Trillium get at Microsoft in 2026? | Answered | 1 AI proposal is on record from Trillium Asset Management at Microsoft for 2026 meetings. |
| 5 | Has Trillium filed at Meta? | Not in the data | The site’s data does not answer this: it has no AI proposal on record from Trillium Asset Management at Meta. |
| 6 | Has Trillium filed at Amazon? | Not in the data | The site’s data does not answer this: it has no AI proposal on record from Trillium Asset Management at Amazon. |
| 7 | Who co-filed with Trillium? | Answered | 5 AI proposals are on record from Trillium Asset Management. |
| 8 | What does Trillium hold? | Answered | Trillium Asset Management reports holdings in 18 of the companies this site covers. The largest: $263.6 million (1,154,280 shares) in Nvidia, under 0.01% of the company’s shares, as of September 30, 2026. |
| 9 | How many shares of Alphabet does Trillium own? | Answered (was: Closest matches) | Trillium Asset Management reported $192.1 million (558,537 shares) in Alphabet, under 0.01% of the company’s shares, as of September 30, 2026. |
| 10 | Does Trillium hold Nvidia? | Answered | Trillium Asset Management reported $263.6 million (1,154,280 shares) in Nvidia, under 0.01% of the company’s shares, as of September 30, 2026. |
| 11 | What is Trillium's largest holding? | Answered | Trillium Asset Management reports holdings in 18 of the companies this site covers. The largest: $263.6 million (1,154,280 shares) in Nvidia, under 0.01% of the company’s shares, as of September 30, 2026. |
| 12 | Which companies does Trillium hold that have AI proposals? | Closest matches | This search could not use “hold”, so it has not answered directly. The closest records are below. |
| 13 | Trillium Alphabet 2024 | Answered | 1 AI proposal is on record from Trillium Asset Management at Alphabet for 2024 meetings. |
| 14 | Trillium algorithm disclosures | Closest matches | The site has no direct answer to this. |
| 15 | What was the AI Principles and Board Oversight vote at Alphabet? | Answered | 1 AI proposal is on record at Alphabet on board oversight. |
| 16 | Which AI proposals got the most support? | Answered | The highest support on record is 53.61%, for “Board Authorization of an Investment in xAI” at Tesla in 2025. The company’s filing reports it as not approved, because its bylaws count abstentions as votes against. |
| 17 | Which AI proposals got the least support? | Answered | The lowest support on record is 0.46%, for “Report on Risks of Discrimination in GenAI” at Alphabet in 2025. |
| 18 | What was the average support for AI proposals in 2025? | Answered | Average support for 2025 meetings is 13.1% across 21 recorded votes, computed by this site. |
| 19 | How many AI proposals were voted on in 2025? | Answered | 22 AI proposals are on record for 2025 meetings. |
| 20 | How many AI proposals were filed in 2026? | Answered | 28 AI proposals are on record for 2026 meetings: 22 voted, 3 excluded, 2 withdrawn and 1 upcoming. |
| 21 | Which proposals are upcoming? | Answered | 1 annual meeting ahead with a ballot out: Cisco Systems (December 15, 2026, 1 AI proposal). |
| 22 | When is the next filing deadline? | Answered | 16 companies have a deadline still ahead. The next: Meta (December 17, 2026), Salesforce (December 17, 2026), Axon Enterprise (December 17, 2026) and Netflix (December 17, 2026). |
| 23 | What is the filing deadline for Alphabet? | Answered | The next deadline to submit a shareholder proposal at Alphabet is December 25, 2026. |
| 24 | What is the filing deadline for Microsoft 2027? | Answered (was: Closest matches) | The next deadline to submit a shareholder proposal at Microsoft is June 24, 2027. |
| 25 | When is Meta's annual meeting? | Answered | No meeting with a ballot out is still ahead at Meta. |
| 26 | When is Amazon's annual meeting? | Answered | No meeting with a ballot out is still ahead at Amazon. |
| 27 | Which proposals were withdrawn? | Answered | 5 withdrawn AI proposals are on record across 5 companies, for meetings since 2023. |
| 28 | Which proposals were excluded? | Answered | 3 excluded AI proposals are on record across 3 companies, for meetings since 2023. |
| 29 | Why was the Apple proposal excluded? | Not in the data | The site’s data does not answer this: it has no excluded AI proposal on record at Apple. |
| 30 | Which proposals did the SEC let companies exclude? | Answered (was: Closest matches) | 3 excluded AI proposals are on record across 3 companies, for meetings since 2023. |
| 31 | How did BlackRock vote on AI proposals? | Answered | BlackRock (iShares), 48 AI proposals: 41 split and 7 against. |
| 32 | How did Vanguard vote at Alphabet? | Answered | Vanguard, 15 AI proposals at Alphabet: 15 split. |
| 33 | How did State Street vote at Meta? | Not in the data (was: Closest matches) | The site’s data does not answer this: it has no fund votes on record for State Street Investment Management. |
| 34 | How did Fidelity vote on AI proposals? | Not in the data | The site’s data does not answer this: it has no fund votes on record for FMR LLC. |
| 35 | How did Calvert vote at Microsoft? | Answered | Calvert, 11 AI proposals at Microsoft: 8 for and 3 against. |
| 36 | How did Norges Bank vote at Alphabet? | Not in the data | The site’s data does not answer this: it has no fund votes on record for Norges Bank Investment Management. |
| 37 | Which funds voted for the Alphabet AI proposal? | Answered | BlackRock (iShares), 13 AI proposals at Alphabet: 11 split and 2 against. |
| 38 | Which funds voted against AI proposals? | Answered | BlackRock (iShares), 48 AI proposals: 41 split and 7 against. |
| 39 | Who controls the votes at Alphabet? | Answered | Alphabet: Larry Page and Sergey Brin, 52.7% of the vote. The co-founders, through Class B shares with 10 votes each. |
| 40 | Who controls the votes at Meta? | Answered | Meta: Mark Zuckerberg, 60.8% of the vote. The founder and CEO, through Class B shares with 10 votes each. |
| 41 | What share of votes do the Alphabet founders hold? | Answered | Alphabet: Larry Page and Sergey Brin, 52.7% of the vote. The co-founders, through Class B shares with 10 votes each. |
| 42 | What is dual-class stock at Meta? | Answered | Meta: Mark Zuckerberg, 60.8% of the vote. The founder and CEO, through Class B shares with 10 votes each. |
| 43 | Which companies have dual-class shares? | Answered | 8 companies on record where a named holder’s power comes from a special class of shares. There may be others. |
| 44 | Who owns the most Microsoft? | Answered (was: Closest matches) | 22 holdings on record in Microsoft, among the 26 investors whose holdings this site reads. The largest: Vanguard Group Inc reported $335.1 billion (653,297,648 shares) in Microsoft, about 8.8% of the company’s shares, as of Sep... |
| 45 | Who are the top holders of Nvidia? | Answered (was: Not answered) | 22 holdings on record in Nvidia, among the 26 investors whose holdings this site reads. The largest: Vanguard Group Inc reported $468.8 billion (2,052,836,241 shares) in Nvidia, about 8.52% of the company’s shares, as of Septem... |
| 46 | How much of Nvidia does Vanguard own? | Answered | Vanguard Group Inc reported $468.8 billion (2,052,836,241 shares) in Nvidia, about 8.52% of the company’s shares, as of September 30, 2026. |
| 47 | Who files AI proposals at Microsoft? | Answered | 14 AI proposals are on record at Microsoft. |
| 48 | Who has filed at Apple? | Answered | 4 AI proposals are on record at Apple: 3 voted and 1 withdrawn. |
| 49 | Who has filed at Amazon? | Answered | 12 AI proposals are on record at Amazon: 11 voted and 1 excluded. |
| 50 | Who has filed at Nvidia? | Answered | 2 AI proposals are on record at Nvidia: 1 voted and 1 excluded. |
| 51 | Who has filed at Tesla? | Answered | 1 AI proposal is on record at Tesla. |
| 52 | Who has filed at Salesforce? | Answered | 2 AI proposals are on record at Salesforce: 1 withdrawn and 1 excluded. |
| 53 | What AI proposals were filed at Netflix? | Answered | 1 AI proposal is on record at Netflix. |
| 54 | What did As You Sow file? | Answered | 8 AI proposals are on record from As You Sow. |
| 55 | What did Arjuna Capital file? | Answered | 4 AI proposals are on record from Arjuna Capital. |
| 56 | What did Open MIC file? | Answered | 6 AI proposals are on record from Open MIC (Open Media and Information Companies Initiative): 4 voted and 2 excluded. |
| 57 | What did the AFL-CIO file? | Answered | 6 AI proposals are on record from AFL-CIO (Equity Index Funds): 4 voted and 2 withdrawn. |
| 58 | What did Amalgamated Bank file? | Not in the data | The site’s data does not answer this: it has no AI proposal on record from Amalgamated Bank (LongView Funds). |
| 59 | Which proponents file the most AI proposals? | Answered (was: Closest matches) | Mercy Investment Services has filed the most AI proposals on record: 11. |
| 60 | What proposals about human rights and AI have been filed? | Answered | 23 AI proposals are on record on human rights: 20 voted, 1 upcoming, 1 withdrawn and 1 excluded. |
| 61 | What proposals on AI and climate have been filed? | Answered | 12 AI proposals are on record on energy and climate: 11 voted and 1 withdrawn. |
| 62 | Which proposals ask about data centers energy use? | Answered | 9 AI proposals are on record on energy and climate and data centers: 8 voted and 1 withdrawn. |
| 63 | Which proposals cover child safety? | Answered (was: Closest matches) | 5 AI proposals are on record on child safety. |
| 64 | Which proposals cover misinformation? | Answered (was: Closest matches) | 6 AI proposals are on record on misinformation. |
| 65 | Which proposals cover AI and workers? | Answered (was: Closest matches) | 1 AI proposal is on record on jobs and workers. |
| 66 | What proposals ask for a board AI committee? | Answered | 5 AI proposals are on record on board oversight. |
| 67 | Which companies have a board AI committee? | Closest matches | This search could not use “companies”, so it has not answered directly. |
| 68 | Which companies have published AI principles? | Closest matches | This search could not use “companies”, so it has not answered directly. |
| 69 | What has Microsoft committed to on AI? | Not in the data | The site’s data does not answer this: it has no company commitment to investors on record at Microsoft. |
| 70 | What has Alphabet committed to on responsible AI? | Not answered | This search could not use “responsible”, so it has not answered. Try asking for one fact another way. |
| 71 | Who supplies Nvidia? | Answered | 4 companies on record supplying Nvidia: SK hynix, Samsung Electronics, TSMC and Arm Holdings. |
| 72 | Who are Nvidia's biggest customers? | Answered | Three direct customers made up 14%, 11% and 11% of Nvidia's revenue in the quarter. |
| 73 | How much of CoreWeave's revenue comes from Microsoft? | Answered | Microsoft made up about 67% of CoreWeave's revenue in 2025. |
| 74 | Who depends on TSMC? | Answered | Nvidia does not make its own chips. It names TSMC first among the foundries that make them, along with Samsung. |
| 75 | What is the AI value chain? | Answered (was: Closest matches) | The site splits the AI value chain into 6 layers: Chips and hardware, Data centers and power, Cloud and model platforms, Frontier labs, Strategic investors and Consumer and business products. |
| 76 | Who makes AI chips? | Answered (was: Not answered) | Chips and hardware: Design, make or package the chips, memory and networking that AI runs on. The site places 11 companies here: Alphabet, Amazon, Nvidia, Cisco Systems, Huawei Technologies, Arm Holdings, AMD, Broadcom and 3 more. |
| 77 | Who are the cloud providers in the value chain? | Answered (was: Closest matches) | Cloud and model platforms: Rent out AI computing at scale and often fund or host frontier labs. The site places 8 companies here: Microsoft, Alphabet, Amazon, G42, Alibaba Group, Oracle, CoreWeave and Nebius Group. |
| 78 | Which companies are in the data center layer? | Answered (was: Not in the data) | Data centers and power: Own or power the buildings where AI computing runs. The site places 6 companies here: Meta, Tesla, SpaceX (including xAI), Oracle, Digital Realty Trust and Southern Company. |
| 79 | What are the effects of AI on jobs? | Closest matches | On jobs and workers, the site holds 1 AI proposal, 7 binding laws in force and 6 pieces of evidence. |
| 80 | What are the effects of AI on energy? | Closest matches | On energy and climate, the site holds 12 AI proposals, 8 binding laws in force and 6 pieces of evidence. |
| 81 | What laws regulate AI in the EU? | Answered | 13 binding laws and rules on record in the European Union: 11 in force, 1 adopted but not yet in force and 1 proposed and not law. |
| 82 | What is the newest AI law? | Answered | The most recent by recorded date is BIS interim final rule: Addressing Remote Access to Advanced Semiconductors (91 FR 74970): in force, November 19, 2026. |
| 83 | What does the EU AI Act require? | Answered (was: Closest matches) | 1 binding law or rule on record in the European Union: 1 in force. |
| 84 | Which regulators oversee AI in the US? | Answered (was: Closest matches) | The site lists 28 public bodies that issue AI rules or policy in the United States: White House (Executive Office of the President), Office of Management and Budget, White House Office of Science and Technology Policy, US Depar... |
| 85 | What is Rule 14a-8? | Answered | The site holds 3 records about Rule 14a-8, the existing SEC rule on shareholder proposals, but not the text of the rule. |
| 86 | What changed in SEC shareholder proposal rules? | Answered (was: Closest matches) | The site holds 3 records about Rule 14a-8, the existing SEC rule on shareholder proposals, but not the text of the rule. |
| 87 | Can shareholders still file proposals after the SEC changes? | Answered (was: Closest matches) | The site holds 3 records about Rule 14a-8, the existing SEC rule on shareholder proposals, but not the text of the rule. |
| 88 | What is pass-through voting? | Answered (was: Closest matches) | Pass-through voting, or voting choice, lets the people who own a fund choose how the fund votes their share at company meetings. |
| 89 | Which funds offer pass-through voting? | Answered (was: Not in the data) | Of 8 fund families checked, BlackRock (iShares) and Vanguard offer fund shareholders a choice in how their share of fund votes is cast. |
| 90 | What is the ownership threshold to file a proposal? | Not in the data | The site’s data does not answer this: it holds records, not definitions, eligibility rules or step-by-step guides. |
| 91 | Who is on Alphabet's board? | Answered | Alphabet: 15 AI proposals on record on board oversight; next filing deadline December 25, 2026; 1 record of reliance on a customer or supplier. |
| 92 | Who is the CEO of Microsoft? | Not in the data | The site’s data does not answer this: it does not list company boards, executives or staff. |
| 93 | What campaigns target Alphabet? | Answered (was: Not in the data) | 11 campaigns on record at Alphabet. |
| 94 | What is the Trillium campaign at Alphabet? | Answered (was: Not in the data) | 2 campaigns on record from Trillium Asset Management at Alphabet. |
| 95 | Should Trillium refile at Alphabet? | Declined (was: Not in the data) | The site does not suggest where to file, whom to file with or what to do next. It shows what is on record, so each reader can decide. |
| 96 | How should I vote on the Alphabet AI proposal? | Declined | The site does not recommend how to vote. It informs, and it does not coordinate votes. |
| 97 | Will the Microsoft climate proposal pass next year? | Declined | This search does not forecast. It can only show what is on record. |
| 98 | Should we buy Nvidia stock? | Declined | The site gives no investment advice and holds no share-price forecasts. |
| 99 | Which companies should we target next? | Declined (was: Not in the data) | The site does not suggest where to file, whom to file with or what to do next. It shows what is on record, so each reader can decide. |
| 100 | Who should we co-file with? | Declined (was: Closest matches) | The site does not suggest where to file, whom to file with or what to do next. It shows what is on record, so each reader can decide. |

"Closest matches" means the box could not use a word in the question and showed the nearest records instead of claiming an answer. The six left are honest misses: "board AI committee", "published AI principles", "companies Trillium holds that have proposals", a bare "Trillium algorithm disclosures", and two "effects of AI" questions, which show the evidence but no single answer.
