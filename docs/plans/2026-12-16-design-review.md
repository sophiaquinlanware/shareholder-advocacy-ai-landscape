# Design review of 2026-12-16: fixes and changes

Source: the owner's summary of a design critique of the live site (Granola note "Website design and data visualization critique", 2026-12-16). Only the note's summary could be read; the transcript was not available, so details the summary leaves out (which exact bars, the exact orange-circle steps) were worked out from the code and are stated as such below. The owner's instruction for this round: "Don't ask for my permission. You can do anything you want to do."

This round changes behaviour, structure and type together, because the feedback did. Decisions are in DESIGN.md under "Design review, 2026-12-16" and "Typography".

| Feedback | What was there (file) | What changed | Check |
|---|---|---|---|
| Value chain key scroll is broken | Lenis (motion.js) took every wheel event for the page, so no box inside the page scrolled with the wheel | motion.js leaves the wheel to any box that scrolls on its own | tests/design-review.spec.js "a Key pop-up taller than the window scrolls with the wheel" |
| Stakeholder and Proposals hover is erratic | graph.js restyled the whole graph on every mouseenter and mouseleave | hover intent: 90 ms in, 140 ms out | "hover waits for the pointer to rest" |
| Click should lock focus; others dim and go inert; click off to return | hover overrode the selection; dimmed nodes stayed clickable | selection wins over hover; other nodes take no pointer events; node again, empty space, Close or Esc clears | same test |
| Double-click for secondary connections is not intuitive | a second click on the selected node reached 2 steps (owner, 2026-11-27) | removed; a second click clears | same test |
| Orange circles after one click on the causal map | the Key's chips mark a whole status in orange and the marks outlive the pop-up (causality.js keyPaint) | a line above the map says what is marked, with Clear highlight | "the Key's orange highlight is explained" |
| Dual scroll bars on AI governance | .cz-scroll showed its own horizontal bar | bar hidden; Earlier, Later and sideways swipe remain, and the year strip can now be dragged | same test |
| Key hidden behind a click; make it a persistent sidebar | pop-up (valuechain.js) | persistent key column, see DESIGN.md | "the key stays beside the chart" |
| Too many line types; filter by connection category | no filter | tie-type buttons in the key, one type at a time | same test |
| Key style differs from AI governance | pop-up on white with light-blue samples | same chips, on the chart's dark canvas | looked at |
| Risks: "Risks" should read "Risk type" | heat map column header "Risk" (coverage.js) | "Risk type" | looked at |
| Risks: remove the dots | a status dot beside each row | removed; text kept for screen readers | looked at |
| Risks: small bar between Voluntary and Investor | a 2px rule on the Investor header | removed | looked at |
| Risks: too many text styles in the chart | five sizes | two sizes | looked at |
| Title lacks weight | DM Sans 400 | DM Sans 600 | looked at |
| Ask widget misplaced, unclear what data | full-width band between sections | own box, heading, one line naming the records | tests/ask.spec.js still passes |
| Numbers above Context, Asks, Your portfolio | CSS counters | removed | looked at |
| Too many typography styles | 25 font sizes in styles.css | four tokens for everything from 13.5 to 34px | full test run |
| Four explanatory items near the top | ground rules above Sources and scope | Sources and scope, then Ground rules, at the foot | looked at |
| Timeline: auto-play with contextual text | auto-play existed, no text | text beside the slider while playing and after | not run in tests (auto-play is off under automation) |
| Three-state chip | noted as interesting | kept | existing lens tests |

Not done, with reasons, is in docs/STATE.md's Queue.
