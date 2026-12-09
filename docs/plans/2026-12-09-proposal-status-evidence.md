# Proposal status from public statements (2026-12-09)

## Why

Feedback from Trillium (Granola meeting, 2026-12-09): a proposal's status is often not public. Withdrawal agreements
are usually private, press releases are rare and joint announcements almost never happen. The suggestion was to read
press releases, announcements and earnings-call transcripts for indirect signals, and to try it first on a Microsoft
water-disclosure case.

## What was built

- `scripts/status_evidence.py` writes `data/status_evidence.json`, and runs weekly in `refresh.yml` after `sec_leads.py`.
- It covers every proposal whose result is not settled: upcoming, pending, excluded, or withdrawn with no recorded commitment.
- It looks in three places:
  - **SEC EDGAR full-text search** at the company's CIK: 8-K press-release exhibits, DEFA14A, DEF 14A, and PX14A6G exempt solicitations.
    - It searches for the filer's name and for the proposal's key terms together with "proposal".
    - It needs `SEC_USER_AGENT`, so locally it is skipped unless `.env` sets it.
  - **News and press releases** through Google News RSS.
  - **Earnings-call transcripts** that companies publish themselves, listed by ticker in `data/transcript_sources.json`.
    - The list is empty for now.
    - Only a passage of 24 words or fewer and the link are stored.
- Each hit carries a signal: withdrawal, commitment, exclusion, vote or mention, read from the words around the match.
- Each hit also carries `reviewed: false`. Nothing changes a proposal's status; a person confirms the hit and edits `proposals.json` by hand.
- The Proposals tab shows hits under the proposal, marked "found automatically, not yet reviewed".
  - News hits that only mention the proposal are hidden until reviewed, because they are noisy.

## First run (news only, 11 proposals)

The run found one signal. On 2026-11-30, CTech reported that Microsoft shareholders would vote on the data-centre
proposal about Israel and the Gulf (msft-2026-6). That matches its recorded status, "upcoming". The other ten had no
signal from news.

## Microsoft water test case (research, 2026-12-09)

- **The proposal:** no Rule 14a-8 water proposal was filed at Microsoft in 2024, 2025 or 2026.
  - None appears in the proxy statements, the no-action letters or the exempt solicitations.
  - The water push reported by Reuters (2026-04-06) named Trillium, Green Century and Calvert. Trillium's water-related proposal was at Alphabet. At Microsoft, Trillium filed a climate proposal (msft-2026-4) and used water only as an argument for it (PX14A6G, 2026-10-27).
- **The outcome:** Microsoft did publish water use by data-centre site.
  - It committed to this on 2026-01-13, three months before the investor push.
  - It delivered the figures in its 2026 environmental data fact sheet (Table 15).
  - No source links the disclosure to investor pressure.
- **Which sources carried a signal:**
  - Company blogs and the sustainability data showed the outcome.
  - News showed the ask.
  - Proxies were useful only to show that no proposal was filed.
  - Earnings calls (four checked) never said "water".
  - No filer press release claimed a result.
- **Verdict:** a status can be inferred only loosely: an informal ask, never filed at Microsoft, with the disclosure later delivered. Calling it "won" or "settled" would claim more than the sources show.
- **Implication:** company publications (blogs, sustainability data) matter more than earnings calls for disclosure asks. A pressure campaign with no SEC event behind it is not a proposal, and the data has no place for one yet.

## Next

- Add `SEC_USER_AGENT` to `.env` to run the SEC source locally. It runs weekly in CI already.
- Add company-hosted transcript URLs to `data/transcript_sources.json`.
- Consider a record type for engagement campaigns that never became proposals (owner's call).
