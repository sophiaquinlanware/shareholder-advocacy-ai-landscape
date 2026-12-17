// Scenario modelling (sim.js) and the section order: context first, planning and testing last.
import { expect, test } from "@playwright/test";

async function open(page, path) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

test("sections run from context to planning, each pointing to the next", async ({ page }) => {
  await open(page, "/index.html#network");
  const tabs = await page.locator('.tabs [role="tab"][data-group]').allTextContents();
  expect(tabs.map((s) => s.trim())).toEqual([
    "Principles",
    "AI value chain",
    "Risks of AI",
    "AI governance",
    "Stakeholders",
    "Proposals",
    "Plan and test",
    "Visual lab",
    "The data",
  ]);
  await page.locator("#grp-engaging .next-section a").click();
  await expect(page.locator("#grp-proposals")).toBeVisible();
  await expect(page.locator("#grp-proposals #tab-network")).toBeVisible();
  await page.locator("#grp-proposals .next-section a").click();
  await expect(page.locator("#tab-planner")).toBeVisible();
});

// Owner, 2026-12-10: Scenario modelling tests the plans you made in Plan an engagement; no form to re-enter them.
async function seedPlans(page, plans) {
  await page.goto("/index.html#start");
  await page.evaluate((p) => {
    localStorage.setItem("planner-plans-v1", JSON.stringify(p));
    sessionStorage.clear();
  }, plans);
}

test("the view opens on your saved plans, with no form to re-enter them", async ({ page }) => {
  await seedPlans(page, [
    { co: "microsoft", ask: "ask-ai-oversight-reporting", mine: "", saved: "2026-12-10" },
    { co: "amazon", ask: "ask-dc-climate-energy", mine: "", saved: "2026-12-09" },
  ]);
  await open(page, "/index.html#simulate");
  await expect(page.locator("#tab-simulate h2")).toHaveText("Scenario modelling");
  await expect(page.locator("#sim-list .sim-card")).toHaveCount(2);
  await expect(page.locator("#sim-list .sim-card").first()).toContainText("Microsoft");
  await expect(page.locator("#tab-simulate select")).toHaveCount(0);
  await expect(page.locator("#sim-test")).toBeEmpty();
});

// Owner, 2026-12-11: "when you first open this tab it should only have the title, a quick description, with the boxes
// of your plans under"; a plan in the link, or one tested earlier, does not open its charts by itself.
test("coming back to the view shows only the plan cards", async ({ page }) => {
  await seedPlans(page, [{ co: "microsoft", ask: "ask-ai-oversight-reporting", mine: "", saved: "2026-12-10" }]);
  await open(page, "/index.html?plan=amazon~ask-dc-climate-energy#simulate");
  await expect(page.locator("#sim-list .sim-card")).toHaveCount(2);
  await expect(page.locator("#sim-test")).toBeEmpty();
  await page.locator("#sim-list [data-test]").first().click();
  await expect(page.locator("#sim-h-test")).toBeVisible();
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  await page.locator("#tabbtn-planner").click();
  await page.locator("#tabbtn-simulate").click();
  await expect(page.locator("#sim-test")).toBeEmpty();
});

test("choosing a plan shows five questions, each sourced and labelled", async ({ page }) => {
  await seedPlans(page, [{ co: "microsoft", ask: "ask-ai-oversight-reporting", mine: "", saved: "2026-12-10" }]);
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  const test1 = page.locator("#sim-test");
  await expect(test1.locator(".sim-q")).toHaveCount(6);
  await expect(test1.locator("#sim-h-q1")).toContainText("clear the bar");
  await expect(test1.locator("#sim-h-q1").locator("..")).toContainText("Brier score");
  await expect(test1.locator("#sim-h-q3").locator("..")).toContainText("BlackRock");
  await expect(test1.locator("#sim-h-q5").locator("..")).toContainText("Leading a coalition");
  // Said once, in the view's description (owner, 2026-12-11).
  await expect(page.locator("#tab-simulate .intro")).toContainText("this site’s estimate from its records, not advice");
  await expect(test1.locator(".sim-test-head p")).toHaveCount(0);
  await expect(test1.locator(".fig-src")).toHaveCount(4);
  await expect(page.locator("#sim-list .sim-card-on")).toHaveCount(1);
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  await page.getByRole("button", { name: "Close" }).click();
  await expect(test1).toBeEmpty();
});

test("the planner's next step saves the plan, opens it in Scenario modelling, and lists it on the map", async ({
  page,
}) => {
  await seedPlans(page, []);
  await open(page, "/index.html?plan=amazon~ask-dc-climate-energy#planner");
  await page.waitForSelector("#pl-out h3");
  await page.locator('input[name="pd-rung"][value="ir"]').check();
  await page.locator("#pl-next").click();
  await expect(page.locator("#tab-simulate h2")).toHaveText("Scenario modelling");
  await expect(page.locator("#sim-h-test")).toContainText("Amazon");
  await expect(page.locator("#sim-list .sim-card").first()).toContainText("Saved");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("planner-plans-v1")));
  expect(saved.map((p) => p.ask)).toContain("ask-dc-climate-energy");
  await page.locator("#tabbtn-mapeng").click();
  await expect(page.locator("#eg-plans li").first()).toContainText("Amazon: Data center energy");
  await expect(page.locator("#tab-network")).toBeVisible();
  // The blue button on a plan card goes back to the plan.
  await page.locator("#tabbtn-simulate").click();
  await page.locator("#sim-list .sim-card a.bd-btn").first().click();
  await expect(page.locator("#pl-co")).toHaveValue("amazon");
  await expect(page.locator("#pl-ask")).toHaveValue("ask-dc-climate-energy");
});

test("a refile the rule allows is not shown as blocked by a vote from a filer critical of ESG", async ({ page }) => {
  // Amazon, data center energy: 20.11% in 2025, then 18.39% and an anti-ESG 1.23% in 2026. 18.39% clears the 15% bar.
  await seedPlans(page, [{ co: "amazon", ask: "ask-dc-climate-energy", mine: "", saved: "2026-12-10" }]);
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  const path = page.locator("#sim-h-q5").locator("..");
  await expect(path.locator(".sim-path-bar").first()).not.toHaveAttribute("aria-label", /Blocked from refiling 100%/);
});

test("the role-play has a brief for every actor, opens in Claude, and keeps a pasted transcript as text", async ({
  page,
}) => {
  await seedPlans(page, [{ co: "microsoft", ask: "ask-ai-oversight-reporting", mine: "", saved: "2026-12-10" }]);
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  // Opening a plan glides to it; wait for the page to be still before clicking inside it.
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  const brief = page.locator("#sim-rp-brief");
  await expect(brief).toContainText("Microsoft (MSFT)");
  await expect(brief).toContainText("Board oversight and AI transparency reporting");
  for (const who of [
    "BlackRock",
    "Vanguard",
    "Proxy advisors",
    "Co-filers",
    "Frontier lab reached",
    "board and management",
  ])
    await expect(brief).toContainText(who);
  await expect(brief).toContainText("not a prediction");
  await expect(page.locator(".sim-actors > li")).toHaveCount(7);
  const [popup] = await Promise.all([page.waitForEvent("popup"), page.locator('[data-rp-open="round"]').click()]);
  expect(popup.url()).toContain("claude.ai/new?q=");
  await popup.close();
  await page.locator(".sim-paste > summary").click();
  await page.locator("#sim-rp-text").fill("<b>Company:</b> we would engage.");
  await page.locator("#sim-rp-save").click();
  await expect(page.locator(".sim-transcript")).toContainText("Not data");
  await expect(page.locator(".sim-transcript pre")).toHaveText("<b>Company:</b> we would engage.");
});

// Owner, 2026-12-10: "a connection button on the prediction board ... model this and it takes to the scenario
// modelling section", and plans you posted or forecast at the top of Scenario modelling.
// Prediction board is off (window.BOARD_ON in app.js); restore test( when it returns.
test.skip("Model this on a Prediction board question opens that company and ask in Scenario modelling", async ({
  page,
}) => {
  await seedPlans(page, []);
  await open(page, "/index.html#predict");
  const q = page.locator('.bd-card a[data-model="MSFT~ask-dc-climate-energy"]').first();
  await q.click();
  await expect(page.locator("#tab-simulate h2")).toHaveText("Scenario modelling");
  await expect(page.locator("#sim-h-test")).toContainText("Microsoft");
  await expect(page.locator("#sim-h-test")).toContainText("Data center energy");
  await expect(page.locator("#sim-list .sim-card").first()).toContainText("not saved");
});

// Prediction board is off (window.BOARD_ON in app.js); restore test( when it returns.
test.skip("a question naming only a company sends Model this to Plan an engagement", async ({ page }) => {
  await open(page, "/index.html#predict");
  const link = page.locator('.bd-card .bd-model a[href*="#planner"]').first();
  await expect(link).toHaveText("Model this");
  await expect(link).toHaveAttribute("href", /\?plan=[A-Z]+#planner/);
});

// Prediction board is off (window.BOARD_ON in app.js); restore test( when it returns.
test.skip("your plans list posted plans and board forecasts at the top", async ({ page }) => {
  await seedPlans(page, [
    { co: "amazon", ask: "ask-dc-climate-energy", mine: "", saved: "2026-12-10", posted: "2026-12-10" },
  ]);
  await page.evaluate(() =>
    localStorage.setItem("board-mine-v1", JSON.stringify({ "q-msft-2026-4-bar": { p: 0.4, made: "2026-12-10" } })),
  );
  await open(page, "/index.html#simulate");
  const cards = page.locator("#sim-list .sim-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "Amazon" })).toContainText("Posted to the Prediction board");
  await expect(cards.filter({ hasText: "Microsoft" })).toContainText("From your Prediction board forecast");
  await page.evaluate(() => localStorage.removeItem("board-mine-v1"));
});

// Owner, 2026-12-17: on a wide screen the cards had titles one letter to a line and buttons over the text.
test("plan cards stay readable at every width: titles in lines, nothing overlapping, buttons inside", async ({
  page,
}, info) => {
  await seedPlans(page, [
    { co: "cisco-systems", ask: "ask-dc-water", mine: "", saved: "2026-12-17" },
    { co: "nvidia", ask: "ask-customer-due-diligence", mine: "", saved: "2026-12-16" },
    { co: "microsoft", ask: "ask-dc-water", mine: "", saved: "2026-12-11" },
    { co: "alphabet", ask: "ask-child-safety", mine: "", saved: "2026-12-10" },
  ]);
  const widths = info.project.name.startsWith("phone") ? [390] : [760, 1100, 1440, 2000, 2560];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "/index.html#simulate");
    await page.waitForSelector("#sim-list .sim-card");
    const cards = await page.$$eval("#sim-list .sim-card", (els) =>
      els.map((c) => {
        const z = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
        const box = c.getBoundingClientRect();
        const parts = [...c.children].map((x) => x.getBoundingClientRect());
        return {
          head: c.querySelector("h3").getBoundingClientRect().width / z,
          stacked: parts.every((p, i) => i === 0 || p.top >= parts[i - 1].bottom - 1),
          inside: [...c.querySelectorAll(".bd-btn")].every((b) => b.getBoundingClientRect().right <= box.right),
        };
      }),
    );
    expect(cards.length).toBe(4);
    for (const c of cards) {
      expect(c.head, `title width at ${width}`).toBeGreaterThan(200);
      expect(c.stacked, `parts in order at ${width}`).toBe(true);
      expect(c.inside, `buttons inside at ${width}`).toBe(true);
    }
  }
});

test("a plan with no precedent can be tested, from the median of all AI votes", async ({ page }) => {
  await seedPlans(page, [{ co: "microsoft", ask: "ask-new-capability-evals", mine: "", saved: "2026-12-10" }]);
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  await expect(page.locator("#sim-h-test")).toContainText("Test for dangerous capabilities");
  await expect(page.locator("#sim-test")).toContainText("this ask has no recorded vote");
  await expect(page.locator("#sim-test")).not.toContainText("ask-new-");
});

// Five test engagements for Trillium (2026-12-15) turned these up; each test keeps one fixed.
test("an ask no one has filed runs question 5 at a US company, as a first filing", async ({ page }) => {
  await seedPlans(page, [
    { co: "microsoft", ask: "ask-new-incident-reporting", mine: "trillium", saved: "2026-12-15" },
  ]);
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  const q5 = page.locator("#sim-h-q5").locator("xpath=..");
  await expect(q5).not.toContainText("Not modelled for");
  await expect(q5.locator(".sim-path-bar")).toHaveCount(6);
});

test("the test names the step chosen in the plan, and a blocked refile says why question 5 is empty", async ({
  page,
}) => {
  await seedPlans(page, [{ co: "alphabet", ask: "ask-dc-climate-energy", mine: "trillium", saved: "2026-12-15" }]);
  await page.evaluate(() =>
    localStorage.setItem(
      "planner-work-v1",
      JSON.stringify({ plans: { "alphabet~ask-dc-climate-energy": { rung: "vote" } } }),
    ),
  );
  await open(page, "/index.html#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  await expect(page.locator(".sim-step")).toContainText("Votes against directors");
  await expect(page.locator("#sim-h-q5").locator("xpath=..")).toContainText("A refile can be excluded until 2030");
  // "At least" is rounded down: 7.35% over the 47.3% of voting power the founders do not hold is 15.54%, not 16%.
  await expect(page.locator("#sim-test")).toContainText("was at least 15.5%");
});

test("saved dates are the visitor's own day, and document notes run in reading order", async ({ page }) => {
  await open(page, "/index.html?plan=nvidia~ask-customer-due-diligence~trillium#planner");
  expect(await page.evaluate(() => window.LOCAL_DAY(new Date(2026, 11, 15, 23, 30)))).toBe("2026-12-15");
  await page.locator('input[name="pd-rung"][value="coal"]').check();
  const nums = await page.locator("#pd-sheet sup.pd-cite").allInnerTexts();
  const seen = [...new Set(nums.map((n) => +n.replace(/\D/g, "")))];
  expect(seen).toEqual(seen.map((_, i) => i + 1));
});
