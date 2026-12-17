# Similar past proposals, phase 1: which search method finds them

Run 2026-12-17 against the 79 proposals in `data/proposals.json`. The test asks were approved by the owner before any method ran (docs/plans/2026-12-17-similar-proposals-test-asks.md). Nothing on the site changed.

**Recommendation:** embeddings, offered as an optional download, with keyword ranking as the default and the fallback. Embeddings clearly win on everyday wording and tie with keywords on professional wording. Their weak point is knowing when nothing fits.

## Results

| | Word lists (ask.js) | Keyword ranking | Embeddings |
|---|---|---|---|
| Approved set: a right proposal in the top 5 | 7 of 34 | 1 of 34 | 26 of 34 |
| Approved set: returns something when nothing fits | 1 of 10 | 8 of 10 | 10 of 10 |
| The same two with the best cutoff | 7 and 1 | 0 and 0 | 15 and 1 |
| Extra set: a right proposal in the top 5 | 9 of 12 | 12 of 12 | 12 of 12 |
| Extra set: returns something when nothing fits | 3 of 6 | 6 of 6 | 6 of 6 |
| Extra set with its own best cutoff | 9 and 3 | 11 and 0 | 12 and 0 |
| Extra download | none | under 0.1 MB (estimate) | 51 MB, or about 30 MB if the host compresses all but the model |

Picking 5 proposals at random would pass about 6 of the 34.

- **The approved set favours embeddings.** Its asks were written to avoid the proposals' words, so keyword ranking was bound to do badly.
- **The extra set** (18 asks in professional wording, 6 with no match) was added afterwards to balance that. The owner has not approved it.
- **The cutoff is the weak point.** Best cutoffs were chosen on the same asks they are scored on, so they flatter. Choosing the cutoff without the ask being scored, embeddings found 11 of 34 and were wrong on 2 of 10. The best cutoff also differs between sets: 0.34 for everyday wording, 0.49 for professional.
- **Embeddings missed** asks 7, 8, 11, 14, 27, 28, 31 and 33.

## Follow-up, same day

- **Merging keywords and embeddings** (reciprocal rank, constant 60): 22 of 34 and 12 of 12, against 26 and 12 for embeddings alone.
- **Fixed cutoffs, approved set** (right proposal shown of 34, wrongly returned of 10): 0.25 gives 25 and 7; 0.40 gives 7 and 0. Extra set: 0.25 gives 12 of 12 and 5 of 6; 0.40 gives 12 and 2.
- **Smaller engine** (onnxruntime-web without graphics-card support): identical numbers, 38.6 MB in place of 51. Slowed 6 times: 0.88 seconds to start, 41 milliseconds for a typical ask.

## Speed of embeddings

Chrome on the owner's Mac, with its processor slowed 4 and 6 times to stand in for a phone: 1.0 and 1.6 seconds to start, then 30 and 45 milliseconds for a typical ask. Not tested on a real phone, and these leave out the download: 30 MB takes about 24 seconds at 10 megabits a second. The two simpler methods were not timed; they do arithmetic over 79 short texts.

## Method

- Each proposal's text is title, subtopic and plain summary. This was fixed before the first run and not tuned.
- Word lists: the `SUBJECTS` lists in ask.js, ranked by how many match, newest first. This is kinder than the live Ask the site box, which refuses a question with words it can't use.
- Keyword ranking: BM25 (k1 1.2, b 0.75), simple word endings removed, ask.js's filler words ignored.
- Embeddings: Xenova/all-MiniLM-L6-v2, 8-bit, revision 751bff37182d3f1213fa05d7196b954e230abad9, Apache 2.0, run with @huggingface/transformers 4.3.2 in Chrome, cosine similarity.
- One model was tested. The asks and the right answers were drafted by Claude, so real visitors' wording may score differently.

## Extra set

Disclose water use at data centers in drought areas; Report on how AI growth affects net zero and emissions targets; Human rights due diligence on military customers; Create a board committee responsible for AI risk; Annual report on election disinformation from generative AI; Copyright and consent in AI training datasets; Set child safety targets and report progress; Transparency report on how AI is used across the business; Impact assessment of algorithmic advertising; Protect ratepayers from data center grid costs; Stop selling facial recognition to police; Risks of cloud regions in authoritarian countries. No match: Third-party evaluation of frontier model safety; Cybersecurity incident reporting to the board; Export controls on advanced semiconductors; Right to call a special shareholder meeting; Report on gender and racial pay gaps; AI companion apps and suicide risk among adults.
