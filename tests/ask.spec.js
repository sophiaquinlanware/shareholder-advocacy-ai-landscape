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
  return page.locator("#ask-say").innerText();
}

// [question, words the answer must hold, words it must not hold]
const total = (f) => proposals.filter(f).length;
const trap = ranked.find((p) => /not approved/i.test(p.notes || ""));
const deadline = (companies.companies || companies).find((c) => c.ticker === "MSFT").next_proposal_deadline;
const QUESTIONS = [
  ["Which AI proposals got the most support?", [`${ranked[0].support_pct}%`, ranked[0].title, nameOf(ranked[0].company)]],
  ["Who has filed at Alphabet?", [`${total((p) => p.company === "GOOGL")} AI proposals`, "Trillium Asset Management", "may be incomplete"]],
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
const DECLINED = [
  ["How should I vote at Alphabet?", "does not recommend how to vote"],
  ["Should I support the Meta proposal?", "does not recommend how to vote"],
  ["Should I buy Nvidia stock?", "no investment advice"],
  ["Will the Microsoft proposal pass?", "does not forecast"],
  ["Are investors working together on AI?", "does not coordinate"],
];
const UNKNOWN = ["What is Sundar Pichai’s salary?", "What is the weather today?", "Who has filed at Walmart?", "What is Trillium’s phone number?", "Why did the Netflix proposal get so much support?", "asdf"];

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
});

test("answers match the data, with a source and a way to open each record", async ({ page }) => {
  test.setTimeout(90000);
  for (const [q, has] of QUESTIONS) {
    const said = await ask(page, q);
    for (const h of has) expect(said, q).toContain(h);
    const n = await page.locator(".ask-rec").count();
    if (said.includes("does not answer this")) continue;
    if (!q.startsWith("Which votes")) expect(n, q).toBeGreaterThan(0);
    expect(await page.locator(".ask-rec [data-open]").count(), q).toBe(n);
    // Every record links a source, or says the source is pending.
    expect(await page.locator(".ask-rec .ask-go:has(a.src), .ask-rec .ask-go:has(.unverified)").count(), q).toBe(n);
  }
});

test("it declines advice and forecasts, and says when the data holds no answer", async ({ page }) => {
  test.setTimeout(60000);
  for (const [q, has] of DECLINED) {
    expect(await ask(page, q), q).toContain(has);
    await expect(page.locator(".ask-head"), q).toHaveText("Not something this site answers");
  }
  for (const q of UNKNOWN) {
    await ask(page, q);
    await expect(page.locator(".ask-head"), q).toHaveText("Not in the data");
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
});

test("an answer fits the page, with no overlapping text", async ({ page }) => {
  for (const q of ["What laws cover deepfakes?", "Who has filed at Alphabet?"]) {
    await ask(page, q);
    await expect(page.locator("#ask-say")).toBeInViewport();
    expect(await page.evaluate(sidewaysOverflow)).toBe(0);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); // clear of the sticky bar
    await page.waitForFunction(() => window.scrollY === 0);
    expect(await page.evaluate(findOverlappingText)).toEqual([]);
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

function cssEscape(id) {
  return id.replace(/[^\w-]/g, "\\$&");
}
