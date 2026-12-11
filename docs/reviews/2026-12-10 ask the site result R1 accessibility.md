Method: the localhost:8765 files are byte-identical to the worktree. Measured in Chrome with Playwright and axe-core at 1440x900, 390x844, 320x640, and 720x450 (equivalent to 1440 at 200% zoom). No screen reader was run. Scripts, output and screenshots: /private/tmp/claude-503/s/865894601082/scratchpad/a11y/

**REVIEWER: Accessibility SCORE: 78 VERDICT: REVISE**

TOP FAILURES
1. **Opening a record leaves keyboard focus on the tab button, not the record (build).** "Open in Proposals" scrolls to the right row, but focus sits on "Every AI proposal", 530 px above the screen at 1440 and about 930 px above at 390. It takes 14 Tab presses to reach the row. Nothing says which record opened. The other six openers tested also leave focus on a tab. Cause: `open()` in ask-view.js calls `showTab(…, true)` and never focuses the target.
2. **Browser Back loses the place (build).** The answer is kept, but focus goes to the "Principles" tab and scroll drops from 853 to 15 px (1440) and 1277 to 117 (390). Checking several records means finding the place again each time.
3. **The announcement is long (design).** The whole answer sits in one `role="status"`: 118 words for deepfakes, 106 for Alphabet, including 12 filer names. It can't be paused or stepped through as it is read. "Looking through the data…" is replaced 1–28 ms later, so a double announcement is unlikely when data is loaded; on a slow connection it is unverified.

TOP IMPROVEMENTS
1. After opening, focus the record's row or heading (`tabindex="-1"`), and return focus to the same "Open" button on Back.
2. Announce only the status heading, first sentence and record count; leave the rest as ordinary text.
3. At 390 px, raise targets towards 44 px: tool buttons are 36, "More on this record" 20, source links 15. This is advice, not a failure: axe's 24 px target check passed.

Passed:
- axe found 0 violations in `#ask` for 11 questions at both widths.
- Tab order is logical. After Ask, focus stays in the box on desktop; on a phone the next Tab reaches Ask.
- "Show all" focuses the sixth record with a visible outline.
- "Open" buttons are described by their record title, and "More" includes it.
- No sideways scroll at 320 px or 200% zoom. Reduced motion jumps in one step.
- New headings are h3 under the page's h2.

OUT-OF-FIELD NOTES
- Straight and curly apostrophes are mixed ("CoreWeave's" in answers, "CoreWeave’s" in the example).
- A declined vote question still says "The 20 records behind this", though they aren't behind the refusal.
- The form and its text box share one name, "Ask the site’s data", so it may be read twice (unverified).

CONTENT RULES: PASS (the vote question was declined without a recommendation; unreviewed records are labelled)
