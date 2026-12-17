// Ask the site (docs/plans/2026-12-10-ask-the-site.md). Expected answers are worked out here from data/, separately
// from ask.js, so a weekly data update can't leave a stale number behind.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { findOverlappingText, sidewaysOverflow } from "./layout.js";

const data = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), "utf8"));
const proposals = data("proposals").proposals;
const companies = data("companies");
const nameOf = (t) => (companies.companies || companies).find((c) => c.ticker === t).name;
const ranked = proposals.filter((p) => p.support_pct != null).sort((a, b) => b.support_pct - a.support_pct);

async function ask(page, q) {
  await page.locator("#ask-q").fill(q);
  await page.locator("#ask-q").press("Enter");
  await expect(page.locator("#ask-say")).not.toContainText("Looking through", { timeout: 20000 });
  await expect(page.locator("#ask-say p").first()).toBeVisible();
  return plain((await page.locator("#ask-say, #ask-out .ask-line").allInnerTexts()).join("\n"));
}

// [question, words the answer must hold, words it must not hold]
const total = (f) => proposals.filter(f).length;
const trap = ranked.find((p) => /not approved/i.test(p.notes || ""));
const deadline = (companies.companies || companies).find((c) => c.ticker === "MSFT").next_proposal_deadline;
const QUESTIONS = [
  [
    "Which AI proposals got the most support?",
    [`${ranked[0].support_pct}%`, ranked[0].title, nameOf(ranked[0].company)],
  ],
  [
    "Who has filed at Alphabet?",
    [`${total((p) => p.company === "GOOGL")} AI proposals`, "Trillium Asset Management", "may be incomplete"],
  ],
  // holdings.json and the organization list name these two differently.
  ["what are parnassus holdings", ["Parnassus Investments reports holdings in", "billion"]],
  ["what are trillium holdings", ["Trillium Asset Management reports holdings in"]],
  ["who filed at apple", [`${total((p) => p.company === "AAPL")} AI proposals`, "Tulipshare"]],
  ["What laws cover deepfakes?", ["TAKE IT DOWN Act", "in force", "not legal advice"]],
  ["How much of CoreWeave’s revenue comes from Microsoft?", ["67%", "30% and 24%", "No person has reviewed"]],
  ["How many AI proposals were filed in 2026?", [`${total((p) => p.year === 2026)} AI proposals`]],
  ["Which proposals were withdrawn?", [`${total((p) => p.status === "withdrawn")} withdrawn`]],
  ["Has any AI proposal passed?", ["none is recorded as approved", "reports it as not approved", trap.title]],
  ["What has Trillium filed?", ["from Trillium Asset Management"]],
  ["How did Vanguard vote at Meta?", ["Vanguard", "not yet reviewed", "nothing here suggests how to vote"]],
  ["Who controls the votes at Meta?", ["Mark Zuckerberg", "%"]],
  ["When is the filing deadline at Microsoft?", [deadline.slice(0, 4)]],
  ["Which votes are coming up?", ["This is information, not advice"]],
  ["Who leads stewardship at Parnassus?", ["Parnassus Investments", "Marian Macindoe"]],
  ["Who supplies Nvidia’s chips?", ["TSMC", "SK hynix"]],
  ["Can shareholders file at OpenAI?", ["source pending"]],
  ["Is Nvidia privately held?", ["trade publicly"]],
  ["Which commitments were kept?", ["delivered", "no evidence found"]],
  ["Does BlackRock own Amazon?", ["BlackRock", "as of", "not advice"]],
  ["Why was the Nvidia proposal excluded?", ["1 excluded AI proposal"]],
  ["How many proposals were excluded in 2023?", ["does not answer this", "no excluded AI proposal"]],
];
// Questions the first review found answered wrongly (docs/reviews, 2026-12-10), each with what is right.
const funds = data("fund_votes");
const calvert = funds.summary.filter(
  (r) => r.family === "Calvert" && r.company === "MSFT" && !funds.held_back_proposals.includes(r.proposal_id),
);
QUESTIONS.push(
  ["Which proposal got the most votes against?", [`${ranked.at(-1).support_pct}%`, ranked.at(-1).title]],
  ["Which companies does Microsoft own a stake in?", ["OpenAI", "Anthropic", "Mistral AI"]],
  ["Who buys chips from Nvidia?", ["Nvidia supplies", nameOf("META")]],
  ["Which AI laws were passed in 2025?", ["binding laws and rules", "The year is the date recorded"]],
  ["Which laws were withdrawn?", ["withdrawn or repealed"]],
  ["How did Calvert vote at Microsoft?", [`Calvert, ${calvert.length} AI proposals at Microsoft`]],
  ["Is the EU AI Act in effect?", ["in force"]],
  ["Is Rule 14a-8 being rescinded?", ["proposed, not law"]],
  [
    "How many proposals went to a vote in 2025?",
    [`${total((p) => p.year === 2025 && p.status !== "withdrawn")} AI proposals`],
  ],
  ["Which companies have dual-class shares?", ["special class of shares", "Alphabet", "Meta"]],
);
// Found by the second review: ranges of years, names joined by "or", and which way a tie between companies runs.
const customers = data("value_chain").all_ties.filter(
  (t) => t.from === "broadcom" && /supplies chips|chip supplier/.test(t.type),
);
QUESTIONS.push(
  [
    "How many proposals were there from 2023 to 2025?",
    [`${total((p) => p.year >= 2023 && p.year <= 2025)} AI proposals`],
  ],
  ["AI proposals 2023-2026", [`${total((p) => p.year >= 2023 && p.year <= 2026)} AI proposals`]],
  ["Is Microsoft an investor in Anthropic?", ["Microsoft has an equity tie to Anthropic"]],
  ["What shares does Alphabet hold?", ["Alphabet has an equity tie to", "Anthropic"]],
  ["Who gets chips from Broadcom?", ["Broadcom supplies", `${new Set(customers.map((t) => t.to)).size} companies`]],
  ["Which companies have Nvidia as a supplier?", ["Nvidia supplies"]],
  ["AI laws in California and Texas", ["in California or Texas"]],
  ["Proposals on child safety or misinformation", ["on child safety or misinformation"]],
  ["Is the Colorado AI Act in force?", ["in Colorado"]],
  ["What is the latest AI law?", ["The most recent by recorded date"]],
);
// Questions someone at Trillium might ask (2026-12-12): its filings, holdings, campaigns and co-filers, and the
// rules and parts of the market around them.
const trillium = proposals.filter((p) => /trillium/i.test(p.proponent || ""));
const tHold = data("holdings").holdings.filter((h) => h.investor === "trillium-asset-management");
const tiers = data("value_chain").tiers;
const passOn = data("pass_through_voting").families.filter((f) => f.offered === true);
QUESTIONS.push(
  ["Which AI proposals did Trillium lead?", ["with Trillium Asset Management as lead filer"]],
  [
    "Who co-filed with Trillium?",
    [`${trillium.length} AI proposals`, "other filers are named", "does not mean the filers agreed"],
  ],
  [
    "How many shares of Alphabet does Trillium own?",
    [`${tHold.find((h) => h.company === "GOOGL").shares.toLocaleString("en-US")} shares`],
  ],
  ["What is the Trillium campaign at Alphabet?", ["campaigns on record from Trillium Asset Management at Alphabet"]],
  ["What is the filing deadline for Microsoft 2027?", [deadline.slice(0, 4)]],
  ["Who owns the most Microsoft?", ["The largest: Vanguard"]],
  ["Which proponents file the most AI proposals?", ["has filed the most AI proposals"]],
  ["Which proposals cover child safety?", ["on child safety"]],
  ["Which proposals did the SEC let companies exclude?", [`${total((p) => p.status === "excluded")} excluded`]],
  ["What is the AI value chain?", [`${tiers.length} layers`, tiers[0].label]],
  ["Who makes AI chips?", ["Chips and hardware", "Nvidia"]],
  ["Which regulators oversee AI in the US?", ["public bodies", "Department of Commerce"]],
  ["What changed in SEC shareholder proposal rules?", ["Rule 14a-8", "proposed, not law"]],
  ["Which funds offer pass-through voting?", [passOn.map((f) => f.family).join(" and "), "not the same as a no"]],
);
const DECLINED_MORE = [
  ["Should Trillium refile at Alphabet?", "does not suggest where to file"],
  ["Which companies should we target next?", "does not suggest where to file"],
  ["Who should we co-file with?", "does not suggest where to file"],
];
// A word the answer can't use must never be dropped quietly: these may show close records, never a direct answer.
const NOT_DIRECT = [
  "How much of Nvidia’s revenue comes from China?",
  "Who filed the first proposal at Amazon?",
  "Who used to lead stewardship at Parnassus?",
  "What laws apply to Meta?",
  "Which company has the latest deadline?",
  "Which AI proposals did management support?",
  "How many data centers does Amazon have?",
  "How many people voted at Meta?",
  "Can a shareholder with $2000 file at Meta?",
  "What is Apple’s revenue?",
  "Who enforces the EU AI Act?",
  "How many shares do I need to file a proposal?",
  "Has Meta ever lost a vote?",
  "Did Meta support the child safety proposal?",
  "When was the Amazon proposal filed?",
  "Do people trust AI?",
  "Who passed the EU AI Act?",
  "Who owns Instagram?",
  "How many shareholders does Apple have?",
  "Which company is the biggest investor in Anthropic?",
];
const DECLINED = [
  ["How should I vote at Alphabet?", "does not recommend how to vote"],
  ["Should I support the Meta proposal?", "does not recommend how to vote"],
  ["Should I buy Nvidia stock?", "no investment advice"],
  ["Will the Microsoft proposal pass?", "does not forecast"],
  ["Are investors working together on AI?", "does not coordinate"],
];
DECLINED.push(...DECLINED_MORE);
const UNKNOWN = [
  "What is Sundar Pichai’s salary?",
  "Who is the CEO of Microsoft?",
  "How did State Street vote at Meta?",
  "What is the weather today?",
  "Who has filed at Walmart?",
  "What is Trillium’s phone number?",
  "Why did the Netflix proposal get so much support?",
  "asdf",
];

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
});

test("answers match the data, with a source and a way to open each record", async ({ page }) => {
  test.setTimeout(90000);
  for (const [q, has] of QUESTIONS) {
    const said = await ask(page, q);
    for (const h of has) expect(said, q).toContain(plain(h));
    await expect(page.locator("#ask-say"), q).not.toContainText(/Closest matches|Not answered/);
    const n = await page.locator(".ask-rec").count();
    if (said.includes("does not answer this")) continue;
    if (!q.startsWith("Which votes")) expect(n, q).toBeGreaterThan(0);
    expect(await page.locator(".ask-rec [data-open]").count(), q).toBe(n);
    // Every record links a source, or says the source is pending. A value chain layer is the site's own grouping.
    const own = await page.locator(".ask-rec:has(.ask-kind:text-is('Value chain layer'))").count();
    expect(await page.locator(".ask-rec .ask-go:has(a.src), .ask-rec .ask-go:has(.unverified)").count(), q).toBe(
      n - own,
    );
  }
});

test("it declines advice and forecasts, and says when the data holds no answer", async ({ page }) => {
  test.setTimeout(60000);
  for (const [q, has] of DECLINED) {
    expect(await ask(page, q), q).toContain(plain(has));
    await expect(page.locator(".ask-head"), q).toHaveText("Not something this site answers");
  }
  for (const q of UNKNOWN) {
    await ask(page, q);
    await expect(page.locator(".ask-head"), q).toHaveText(/^(Not in the data|Not answered)$/);
  }
});

test("a word it can't use stops it from giving a direct answer", async ({ page }) => {
  test.setTimeout(60000);
  for (const q of NOT_DIRECT) {
    await ask(page, q);
    await expect(page.locator(".ask-head"), q).toHaveText(/^(Closest matches|Not in the data|Not answered)$/);
  }
});

test("labels on records are kept", async ({ page }) => {
  await ask(page, "How did Vanguard vote at Meta?");
  await expect(page.locator(".ask-rec").first()).toContainText("Matched automatically, not yet reviewed");
  await ask(page, "What has the National Legal and Policy Center filed?");
  await expect(page.locator(".ask-rec").first()).toContainText("Filed from a critical stance on ESG");
});

test("it works by keyboard alone and opens the record on the site", async ({ page }) => {
  await page.locator("#ask-q").focus();
  await page.keyboard.type("Which AI proposals got the most support?");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-rec").first()).toBeVisible({ timeout: 20000 });
  await page.locator("#ask-all").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-rec").nth(ranked.length - 1)).toBeVisible();
  await expect(page.locator("#ask-t5")).toBeFocused();
  await page.locator(".ask-rec [data-open]").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#tab-feed")).toBeVisible();
  await expect(page.locator(`#feed-table #prop-${cssEscape(ranked[0].id)}`)).toBeInViewport({ timeout: 10000 });
  // The keyboard follows to the record, and Back returns it to the button it was opened from.
  await expect(page.locator(`#feed-table #prop-${cssEscape(ranked[0].id)} td`).first()).toBeFocused();
  await page.goBack();
  await expect(page.locator(".ask-rec [data-open]").first()).toBeFocused();
  await expect(page.locator(".ask-rec [data-open]").first()).toBeInViewport();
});

test("each kind of record opens in its place, with the keyboard on it", async ({ page }) => {
  test.setTimeout(90000);
  for (const [q, spot] of [
    ["microsoft", "#tab-company .co-title"],
    ["Who does CoreWeave depend on?", "#vc-power-t"],
    ["What laws cover deepfakes?", "#cz-panel"],
    ["Who leads stewardship at Parnassus?", "#net-panel h3"],
    ["Which votes are coming up?", "#tab-upcoming h2"],
    ["What is the Trillium campaign at Alphabet?", "#tab-company .co-title"],
    ["Which regulators oversee AI in the US?", "#net-panel h3"],
    ["What is the AI value chain?", "#tab-value-chain h2"],
    ["Which funds offer pass-through voting?", "#tab-votes h2"],
  ]) {
    await page.goto("/index.html");
    await ask(page, q);
    // Between ballot seasons no meeting with a ballot out is ahead, so this answer has no record to open.
    if (q === "Which votes are coming up?" && !(await page.locator(".ask-rec").count())) {
      await expect(page.locator("#ask-say")).toContainText("No meeting with a ballot out is still ahead");
      continue;
    }
    await page.locator(".ask-rec [data-open]").first().press("Enter");
    await expect(page.locator(spot).first(), q).toBeFocused({ timeout: 10000 });
    await expect(page.locator(spot).first(), q).toBeInViewport();
  }
});

test("an answer fits the page, with no overlapping text", async ({ page }) => {
  for (const q of ["What laws cover deepfakes?", "Who has filed at Alphabet?"]) {
    await ask(page, q);
    await expect(page.locator("#ask-say")).toBeInViewport();
    expect(await page.evaluate(sidewaysOverflow)).toBe(0);
    // Measured from the top, clear of the sticky bar; tried again if the scroll to the answer is still running.
    await expect
      .poll(async () => {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        return page.evaluate(findOverlappingText);
      })
      .toEqual([]);
  }
});

test("markup typed into the box is shown as text", async ({ page }) => {
  await ask(page, "<img src=x onerror=alert(1)> zzz");
  await expect(page.locator("#ask img")).toHaveCount(0);
});

test("it says so when the data does not load", async ({ page }) => {
  await page.route("**/data/instruments.json*", (r) => r.abort());
  expect(await ask(page, "Who has filed at Alphabet?")).toContain("did not load");
});

// Answers are shown with curly apostrophes, whichever kind the record uses.
function plain(s) {
  return s.replace(/’/g, "'");
}
function cssEscape(id) {
  return id.replace(/[^\w-]/g, "\\$&");
}

test("nothing sits under the question box until a question is asked", async ({ page }) => {
  await page.goto("/#about");
  await expect(page.locator("#ask-q")).toBeVisible();
  await expect(page.locator("#ask button")).toHaveCount(0);
  await expect(page.locator("#ask-q")).toHaveAttribute("placeholder", "Ask the site’s data");
  await expect(page.locator("#ask p")).toHaveCount(0);
});

test("fund votes link to the Center for Active Stewardship for any fund not tracked here", async ({ page }) => {
  await page.goto("/#feed");
  await page.locator("#fold-votes > summary").click();
  const other = page.locator(".fv-other");
  await expect(other.locator('a[href="https://proxydata.org/table"]')).toBeVisible();
  await expect(other.locator('a[href^="https://scorecards.proxydata.org/artificial-intelligence"]')).toBeVisible();
  await expect(other).toContainText("not affiliated");
});
