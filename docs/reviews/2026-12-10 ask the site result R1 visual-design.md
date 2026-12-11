Method: the localhost:8765 files are byte-identical to the worktree. Measured in Chrome with Playwright and axe-core at 1440x900, 390x844, 320x640, and 720x450 (equivalent to 1440 at 200% zoom). No screen reader was run. Scripts, output and screenshots: /private/tmp/claude-503/s/865894601082/scratchpad/a11y/

**REVIEWER: Visual design SCORE: 77 VERDICT: REVISE**

TOP FAILURES
1. **The first answer lands jammed under the sticky menu (build).** At 1440x900 the first line's box starts at 75.8 px and the bar ends at 79, so the bar overlaps it by 3 px. At 720x450 it overlaps by 3 px; at 390 the gap is 0. The hairline and 24 px of space above the answer are hidden (first-d.png, first-m.png, first-z.png). Cause: the scroll in `draw()` (ask-view.js) stops about 29 px too far.
2. **The same scroll hides the question on a laptop (build).** The page moves 666 px, leaving the question box 146 px above the screen. The code comment says that on a desktop the answer "is already in view", but at 900 px tall it triggers the scroll. The reader sees an answer without the question.
3. **Heading hierarchy is inverted (design).** "Not in the data" and "Not something this site answers" are 15 px regular above an 18 px sentence, so the status reads as a stray line (decl-d.png). "The 20 records behind this" is 15 px regular above 15 px medium record titles. DESIGN.md:56 sets h3 at 17 px; styles.css `.ask-head` and `.ask-h` use 15.

TOP IMPROVEMENTS
1. Give the answer a scroll margin so the hairline shows, and scroll on desktop only when the answer is truly off screen, keeping the question visible.
2. Set both answer headings to 17 px, per DESIGN.md.
3. Follow DESIGN.md in two small places. The Ask button's focus ring should be ink (line 194) but measures blue. Weight 600 should be 500 (line 56); this doesn't show, because the font stops at 500.

Passed:
- The form fits the page: site blue, grey tool buttons, 6 px radius, hairline rows, left edge aligned with the text.
- Box and Ask button are both 44 px high, and match the DESIGN.md entry (line 335).
- It sits clearly between the opening sentence and the principles, at both widths.

OUT-OF-FIELD NOTES
- Five records add about 1,000 px at 1440 and 1,200 px at 390, pushing the principles well down.
- The CoreWeave answer's first sentence repeats word for word as the first record's title.
- The grey note wraps at about 590 px under a 734 px bar, leaving a short second line.

CONTENT RULES: PASS (no slogans, decoration or endorsement; sources and review labels are visible)
