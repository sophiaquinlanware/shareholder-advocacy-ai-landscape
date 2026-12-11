REVIEWER: UX and content SCORE: 70 VERDICT: REVISE

About 60 questions run through the CLI; 4 on the live page at 1440 and 390 px. Core questions (support, filers, deadlines, fund votes, who holds the votes) answer clearly, with sources and labels.

TOP FAILURES
1. **It denies facts it holds when one ordinary word is unknown (build; breaks plan rule 3).**
   - "Is the EU AI Act in effect?" → "no law or rule on record in the European Union matching 'effect'". "What is the EU AI Act?" → in force.
   - "Is Rule 14a-8 still in effect?" and "What happened to Rule 14a-8?" → none on record. "Rule 14a-8" finds three.
   - "How many proposals went to a vote in 2025?" → none that mentions "went". "…were voted on in 2025?" → 22.
   - "Who filed the Tesla proposal that got 53%?" → none that mentions "53".
   - The follow-up "none is recorded here" (ask.js:286; laws, :460) is then untrue.
2. **Filing-eligibility questions get an unrelated answer, presented as direct (build).** "How many shares do I need to file a proposal?" → "79 AI proposals are on record across 18 companies…", with 79 records and no "does not answer this". Adding "at Apple" lists Apple's four votes. Only the small grey "Read as: AI proposals" hints at the misreading, and it sits below the answer (ask-view.js:41–44).
3. **"Which companies have dual-class shares?" returns every vote-holder row (build).** ask.js:178 and :562 route it to "Who holds the votes". The list includes Tesla and Oracle, whose lines say "ordinary shares with one vote each".

TOP IMPROVEMENTS
1. Ignore status and filler words (effect, happened, went, still). If a name or law matched but a word did not, show the match and say "could not use the word 'X'". Keep "none on record" for real absences.
2. Give eligibility and threshold questions a plain "does not answer this", plus the 14a-8 records.
3. Shorten long answers. "Who has filed at Alphabet?" runs 12 filers into one sentence, making the answer 411 px tall at 390 px; a short list would scan faster.

OUT-OF-FIELD NOTES
- Data: "Who filed at Tesla?" opens "Also filed by: Stephen Hawk", though no other filer is named.
- Copy: "What proposals are coming up in 2027?" leads with Cisco's December 15, 2026 meeting.
- Visual: in after-390-answer.png the sticky nav covers the fourth example; possibly a full-page capture artefact (unverified).

CONTENT RULES: PASS (vote advice declined; 14a-8 rescission labelled "Proposed, not law"; "not yet reviewed" labels carried; no coordination language). The false "none on record" lines are scored under failure 1.
