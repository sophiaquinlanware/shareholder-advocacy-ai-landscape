// Engagement planner (planner.js): one company and one ask, with sources on every line.
import { expect, test } from "@playwright/test";

async function open(page, query = "") {
  await page.goto(`/index.html${query}#planner`);
  await page.waitForLoadState("networkidle");
  await page.waitForSelector("#pl-co-q");
}

test("the planner opens blank, and a plan shows its parts", async ({ page }, info) => {
  await open(page);
  await expect(page.locator("#pl-co")).toHaveValue("");
  // Only the choices at first (owner, 2026-12-10): investor (optional), company, effect of AI.
  await expect(page.locator("#pl-mine-q")).toBeVisible();
  await expect(page.locator("#pl-co-q")).toBeVisible();
  await expect(page.locator("#pl-area")).toBeVisible();
  for (const id of ["#pl-ask", "#pl-h-share", "#pl-h-post", "#pl-next"]) await expect(page.locator(id)).toBeHidden();
  await expect(page.locator("#pl-out")).toBeEmpty();
  await open(page, "?plan=microsoft~ask-dc-climate-energy");
  await expect(page.locator("#tab-planner h2")).toHaveText("Plan an engagement");
  for (const h of ["#pl-h-time", "#pl-h-rec", "#pl-h-who", "#pl-h-ideas"]) await expect(page.locator(h)).toBeVisible();
  await expect(page.locator("#pl-co")).not.toHaveValue("");
  await expect(page.locator("#pl-ask")).not.toHaveValue("");
  await page.screenshot({ path: `tests/screenshots/${info.project.name}/planner-full.png`, fullPage: true });
});

test("changing the company or ask redraws the plan and keeps it in the address", async ({ page }) => {
  await open(page);
  await page.fill("#pl-co-q", "alphabet");
  await page.press("#pl-co-q", "Enter");
  await expect(page.locator("#pl-co-q")).toHaveValue("Alphabet (GOOGL)");
  await page.selectOption("#pl-area", "physical-footprint");
  await expect(page.locator("#pl-ask optgroup").first().locator("option")).toHaveCount(3); // this effect's filed asks
  await page.selectOption("#pl-ask", "ask-dc-water");
  for (const id of ["#pl-h-share", "#pl-h-post", "#pl-next"]) await expect(page.locator(id)).toBeVisible();
  await expect(page.locator("#pl-h-time")).toContainText("Alphabet");
  await expect(page).toHaveURL(/plan=alphabet~ask-dc-water/);
});

test("a shared link opens the same plan", async ({ page }) => {
  await open(page, "?plan=meta-platforms~ask-child-safety");
  await expect(page.locator("#pl-co")).toHaveValue("meta-platforms");
  await expect(page.locator("#pl-ask")).toHaveValue("ask-child-safety");
});

test("collaborators come with their reasons and sources; the shortlist is switched off", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-ai-misinformation");
  const rows = page.locator("#pl-out .pl-orgs tbody tr");
  await expect(rows.first()).toBeVisible();
  await rows.first().locator(".pl-rec summary").click();
  await expect(rows.first().locator(".pl-why li").first()).toBeVisible();
  // Shortlist off (owner, 2026-12-10); planner.js SHORTLIST_ON brings it back.
  await expect(page.locator(".pl-add")).toHaveCount(0);
  await expect(page.locator("#pl-shortlist")).toHaveCount(0);
});

test("the planner has no grid of its own; a tracker square opens a plan for that square", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-dc-climate-energy");
  await expect(page.locator("#tab-planner .pl-mx")).toHaveCount(0);
  await page.goto("/index.html#tracker");
  const cell = page.locator('#feed-trk .pl-mx[data-co="nvidia"][data-ask="ask-customer-due-diligence"]');
  await cell.click();
  await expect(page.locator("#pl-co")).toHaveValue("nvidia");
  await expect(page.locator("#pl-ask")).toHaveValue("ask-customer-due-diligence");
});

test("fund votes carry a source and review status", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-dc-climate-energy");
  const votes = page.locator(".pl-why li", { hasText: "Its funds voted FOR this ask" }).first();
  await expect(votes.locator("a.src")).toHaveCount(1);
});

test("filings from filers critical of ESG are marked and left out of the support figures", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-ai-training-data");
  const rec = page.locator("#pl-h-rec").locator("..");
  await expect(rec).toContainText("filers critical of ESG and are left out of the support figures");
  await expect(rec.locator("li").first()).toContainText("filed by a filer critical of ESG");
  // The grid leaves them out too: a square filed only by such filers is dashed and shows no support number.
  await page.goto("/index.html#tracker");
  const sq = page.locator('#feed-trk .pl-mx[data-co="microsoft"][data-ask="ask-ai-training-data"]');
  await expect(sq).toHaveClass(/crit/);
  await expect(sq).toHaveAttribute("aria-label", /all by filers critical of ESG/);
  await expect(sq).not.toHaveText(/\d/);
});

test("grid rows keep the full ask name for screen readers and fit two lines on phones", async ({ page }, info) => {
  await page.goto("/index.html#tracker");
  await page.waitForSelector("#feed-trk .pl-mx-row");
  const row = page.locator(".pl-mx-row").first();
  await expect(row.locator(".pl-long")).toHaveText("Data center water use");
  if (info.project.name.startsWith("phone")) {
    const heights = await page
      .locator(".pl-mx-row")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(Math.max(...heights)).toBeLessThan(60);
  }
});

test("a company outside the US proxy rules shows its route, and a link to a company not on file falls back", async ({
  page,
}) => {
  await open(page, "?plan=tencent-holdings~ask-dc-climate-energy");
  await expect(page.locator("#pl-h-time").locator("..")).toContainText("Listed outside the US");
  await expect(page.locator("#pl-h-time").locator("..")).not.toContainText("Rule 14a-8 ends");
  await open(page, "?plan=no-such-company~no-such-ask");
  await expect(page.locator("#pl-co")).not.toHaveValue("");
  await expect(page.locator("#pl-h-time")).not.toContainText("undefined");
});

test("ideas leave out the company and ask already chosen", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-ai-misinformation");
  const ideas = page.locator("#pl-h-ideas").locator("..");
  await expect(ideas.locator('.pl-co[data-co="microsoft"]')).toHaveCount(0);
  await expect(ideas.locator('.pl-ask[data-ask="ask-ai-misinformation"]')).toHaveCount(0);
});

test("where to focus shows a sourced poll for the ask, and the not-found note where there is none", async ({
  page,
}) => {
  await open(page, "?plan=microsoft~ask-dc-water");
  const polls = page.locator("#pl-out .pl-focus .pl-poll");
  await expect(polls.first()).toContainText("79%");
  await expect(polls.first().locator("a.src")).toHaveAttribute("href", /^https:\/\//);
  await page.selectOption("#pl-area", "customer-use");
  await page.selectOption("#pl-ask", "ask-ai-fossil-fuels");
  await expect(page.locator("#pl-out .pl-focus")).toContainText("No poll found");
});

test("the tracker in Proposals and results is keyboard reachable and opens a square in the planner", async ({
  page,
}) => {
  await page.goto("/index.html#tracker");
  await page.waitForSelector("#feed-trk button.pl-mx");
  const first = page.locator("#feed-trk button.pl-mx").first();
  await expect(first).toHaveAttribute("tabindex", "0");
  await first.focus();
  await page.keyboard.press("ArrowRight");
  const second = page.locator("#feed-trk button.pl-mx").nth(1);
  await expect(second).toBeFocused();
  const co = await second.getAttribute("data-co"),
    ask = await second.getAttribute("data-ask");
  await page.keyboard.press("Enter");
  await expect(page.locator("#tab-planner")).toBeVisible();
  await expect(page.locator("#pl-co")).toHaveValue(co);
  await expect(page.locator("#pl-ask")).toHaveValue(ask);
  // One grid on the site: the tracker (owner, 2026-11-27: no redundant graphs).
  expect(await page.locator("#pl-h-mx").count()).toBe(0);
  expect(await page.locator("#pl-h-trk").count()).toBe(1);
});

test("the planner ignores a plan kept by a much older version of the site", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(
          "planner-plan-v1",
          JSON.stringify({ co: "axon", ask: "ask-ai-fossil-fuels", mine: "parnassus" }),
        );
        sessionStorage.setItem("seeded", "1");
      }
    } catch (e) {}
  });
  await open(page);
  await expect(page.locator("#pl-co")).toHaveValue("");
  await expect(page.locator("#pl-ask")).toHaveValue("");
});

test("Your engagement lists the same ask at other companies, with no grid in the planner", async ({ page }) => {
  await page.goto("/index.html?plan=microsoft~ask-customer-due-diligence#planner");
  await page.waitForLoadState("networkidle");
  const focus = page.locator(".pl-focus");
  await expect(focus).toContainText("This ask at other companies");
  await expect(focus).toContainText("Amazon: 37%");
  await expect(page.locator("#tab-planner .pl-mx")).toHaveCount(0);
});

test("Policy environment sits in Your engagement and opens that effect in the Gaps heatmap", async ({ page }) => {
  await page.goto("/index.html?plan=alphabet~ask-dc-water#planner");
  await expect(page.locator("#pl-h-focus")).toHaveText("Your engagement: Data center water use at Alphabet");
  const env = page.locator(".pl-policy-env");
  await expect(env).toContainText("Policy environment");
  await expect(env.locator(".pl-gap")).toHaveText("Water use");
  await env.locator(".pl-gap").click();
  await expect(page.locator('.cv-row.on[data-cv-area="water"]')).toBeVisible();
  await expect(page.locator("#cv-panel")).toBeVisible();
});

test("Plan an engagement shows one Next link; the section's Visual lab link returns on the other tabs", async ({
  page,
}) => {
  await open(page, "?plan=microsoft~ask-dc-climate-energy");
  await expect(page.locator("#pl-next")).toBeVisible();
  await expect(page.locator("#grp-plan > .next-section")).toBeHidden();
  await page.click("#tabbtn-simulate");
  await expect(page.locator("#grp-plan > .next-section")).toBeVisible();
});

test("type a company by name, ticker or a brand it owns; an unclear entry says so and changes nothing", async ({
  page,
}) => {
  await open(page, "?plan=microsoft~ask-dc-climate-energy");
  const q = page.locator("#pl-co-q"),
    pick = page.locator("#pl-co"),
    note = page.locator("#pl-co-q-note");
  await expect(q).toHaveValue("Microsoft (MSFT)");
  for (const [typed, id] of [
    ["nvda", "nvidia"],
    ["google", "alphabet"],
    ["facebook", "meta-platforms"],
  ]) {
    await q.fill(typed);
    await q.press("Enter");
    await expect(pick).toHaveValue(id);
  }
  await q.fill("al");
  await q.press("Enter");
  await expect(note).toContainText("companies match");
  await q.fill("zzz");
  await q.press("Enter");
  await expect(note).toHaveText("No company by that name on this site.");
  await expect(pick).toHaveValue("meta-platforms");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("an effect with one ask opens its plan at once", async ({ page }) => {
  await open(page);
  await page.fill("#pl-co-q", "amazon");
  await page.press("#pl-co-q", "Enter");
  await page.selectOption("#pl-area", "governance-accountability");
  await expect(page.locator("#pl-ask")).toHaveValue("ask-ai-oversight-reporting");
  await expect(page.locator("#pl-h-focus")).toContainText("at Amazon");
});

// Owner, 2026-12-10: "even if there's no precedent you still should be able to plan it".
test("an ask with no precedent can be planned, says so, and drafts from cited evidence", async ({ page }) => {
  await open(page);
  await page.fill("#pl-mine-q", "Private investor");
  await page.press("#pl-mine-q", "Tab");
  await page.fill("#pl-co-q", "anthropic");
  await page.press("#pl-co-q", "Enter");
  await page.selectOption("#pl-area", "frontier-safety");
  await page.selectOption("#pl-ask", "ask-new-safety-framework");
  await expect(page).toHaveURL(/plan=anthropic~ask-new-safety-framework~private-investor/);
  const focus = page.locator(".pl-focus");
  await expect(focus).toContainText("None found in SEC full-text search");
  await expect(focus).toContainText("Anthropic is itself a frontier lab.");
  // Rules and the policy environment are one box (owner, 2026-12-10: "are these two sections redundant?").
  await expect(page.locator(".pl-policy-env .pl-env-rules li").first()).toBeVisible();
  await expect(focus).not.toContainText("Rules and commitments on it");
  await expect(page.locator("#pl-h-rec")).toHaveCount(0);
  const sheet = page.locator("#pd-sheet");
  await expect(sheet).toContainText("frontier AI safety framework");
  await expect(sheet.locator(".pd-sources a").first()).toHaveAttribute("href", /^https:/);
  await page.locator('input[name="pd-rung"][value="board"]').check();
  await expect(sheet).not.toContainText("sustained interest");
  // A refresh or a shared link opens the same plan.
  await page.reload();
  await expect(page.locator("#pl-ask")).toHaveValue("ask-new-safety-framework");
  await expect(page.locator("#pl-mine-q")).toHaveValue("Private investor");
});

// Posting sits at the bottom of the plan, filled in from it; the map tab lists plans to post and shows the graph.
// No test signs in or posts: the sign-in library and the posts table are outside the site.
test("the post form is filled from the plan, and its sign-in box has a form of its own", async ({ page }) => {
  await open(page, "?plan=microsoft~ask-dc-water~parnassus");
  await expect(page.locator("#egp-form [name=summary]")).toHaveValue(/Water/);
  await expect(page.locator("#egp-form [name=fund]")).toHaveValue("Parnassus Investments");
  await page.locator("#egp-acct").scrollIntoViewIfNeeded();
  await expect(page.locator("#egp-form form, #egp-form .bd-acct")).toHaveCount(0);
  await page.locator(".eg-do .bd-btn").click();
  await expect(page.locator(".eg-msg")).toContainText("Tick the box");
});

test("the map lists your plans, posts from there, and filters yours or everyone's", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "planner-plans-v1",
      JSON.stringify([
        { co: "amazon", ask: "ask-dc-climate-energy", mine: "", saved: "2026-12-10" },
        { co: "anthropic", ask: "ask-new-safety-framework", mine: "private-investor", saved: "2026-12-09" },
      ]),
    ),
  );
  await page.goto("/index.html#mapeng");
  await expect(page.locator("#eg-plans li[data-key]")).toHaveCount(2);
  await expect(page.locator("#net-legend")).toBeHidden();
  await expect(page.locator("#net-h2")).toBeHidden();
  await page.locator('[data-post^="anthropic"]').click();
  await expect(page.locator("#egm-form [name=summary]")).toHaveValue(/safety framework/);
  await page.locator('[data-scope="yours"]').click();
  await expect(page.locator("#eg-loadnote")).toContainText("2 planned but not posted, which only you can see");
  // Both companies are on the graph, so both plans are drawn; leaving the tab puts everyone's view back.
  await page.locator("#net-graph").scrollIntoViewIfNeeded(); // the graph draws once it is on screen
  await expect(page.locator("#net-graph text", { hasText: "planned by you, not posted" })).toHaveCount(2, {
    timeout: 15000,
  });
  // A frontier lab is left out of the Proposals view, but not out of a plan made there.
  const drawn = await page.evaluate(() => window.netShown().map((n) => n.label));
  expect(drawn).toEqual(expect.arrayContaining(["Amazon", "Anthropic"]));
  await page.evaluate(() => window.showTab("proposals"));
  await expect(page.locator("#net-legend")).toBeVisible();
  await expect(page.locator('[data-scope="all"]')).toHaveAttribute("aria-pressed", "true");
});

test("a link or refresh with only a company leaves the ask for the reader to choose", async ({ page }) => {
  await open(page, "?plan=alphabet");
  await expect(page.locator("#pl-co-q")).toHaveValue("Alphabet (GOOGL)");
  await expect(page.locator("#pl-ask")).toHaveValue("");
  await page.selectOption("#pl-area", "physical-footprint");
  await page.reload();
  await expect(page.locator("#pl-area")).toHaveValue("physical-footprint");
  await expect(page.locator("#pl-ask")).toHaveValue("");
  await expect(page.locator("#pl-h-focus")).toHaveCount(0);
});

// Owner, 2026-12-10: choosing the coalition step "helps you find filers or investors who might also be interested".
test("the coalition step lists investors and groups with a record, even for an ask with no precedent", async ({
  page,
}) => {
  await open(page, "?plan=anthropic~ask-new-safety-framework");
  await expect(page.locator(".pd-mates")).toBeHidden();
  await page.locator("#pl-out [data-mates]").first().click();
  const mates = page.locator(".pd-mates");
  await expect(mates).toBeVisible();
  await expect(mates).toContainText("Board oversight and AI transparency reporting");
  expect(await mates.locator(".pd-mate").count()).toBeGreaterThan(5);
  await expect(mates.locator(".pd-mate").first().locator("a.src").first()).toHaveAttribute("href", /^https:/);
  await expect(mates).not.toContainText("anti-ESG");
  await expect(page.locator("#pd-sheet")).toContainText("public record on this subject or a related one");
  // With a precedent, whoever filed the same ask comes first.
  await page.goto("/index.html?plan=meta-platforms~ask-child-safety#planner");
  await page.locator('input[name="pd-rung"][value="coal"]').check();
  await expect(page.locator(".pd-mate").first()).toContainText("Child safety and AI");
});

// Owner, 2026-12-10: "when you come back your work is saved". A new tab has no session of its own, as when an emailed
// sign-in link opens one, and the address has no sign-in code, as when that link has expired.
test("your work is there when you come back in a new tab, until you start a new plan", async ({ page, context }) => {
  await open(page);
  await page.fill("#pl-co-q", "microsoft");
  await page.press("#pl-co-q", "Enter");
  await page.selectOption("#pl-area", "physical-footprint");
  await page.selectOption("#pl-ask", "ask-dc-water");
  await page.locator('input[name="pd-rung"][value="board"]').check();
  await page.locator("#pd-sheet").evaluate((el) => {
    el.insertAdjacentHTML("beforeend", "<p>A line of my own.</p>");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.fill("#pt-ask-text", "Resolved: my own request");
  await page.fill("#egp-form [name=summary]", "Report water use at each data center");

  const again = await context.newPage();
  await open(again);
  await expect(again.locator("#pl-co-q")).toHaveValue("Microsoft (MSFT)");
  await expect(again.locator("#pl-ask")).toHaveValue("ask-dc-water");
  await expect(again.locator('input[name="pd-rung"][value="board"]')).toBeChecked();
  await expect(again.locator("#pd-sheet")).toContainText("A line of my own.");
  await expect(again.locator("#pt-ask-text")).toHaveValue("Resolved: my own request");
  await expect(again.locator("#egp-form [name=summary]")).toHaveValue("Report water use at each data center");

  // A shared link opens its own plan and leaves yours alone.
  const shared = await context.newPage();
  await open(shared, "?plan=meta-platforms~ask-child-safety");
  await expect(shared.locator("#pl-co")).toHaveValue("meta-platforms");
  await expect(shared.locator("#pd-sheet")).not.toContainText("A line of my own.");

  await again.locator("#pl-fresh").click();
  await expect(again.locator("#pl-kept")).toBeHidden();
  await expect(again.locator("#pl-co")).toHaveValue("");
  await again.goto("/index.html#mapeng");
  await expect(again.locator("#eg-plans li[data-key]")).toContainText("Microsoft");
});

// A stand-in for the sign-in library, so nothing is sent: it records what would be posted.
async function fakePosting(page, anonymous) {
  await page.route("**/auth/v1/settings", (r) => r.fulfill({ json: { external: { anonymous_users: anonymous } } }));
  await page.route("**/cdn.jsdelivr.net/npm/@supabase/**", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      headers: { "access-control-allow-origin": "*" },
      body: `window.SENT = []; let name = null;
        const read = (t) => { const q = { select: () => q, eq: () => q, order: () => q, limit: async () => ({ data: [] }), maybeSingle: async () => ({ data: name && { display_name: name } }), insert: async (row) => { window.SENT.push([t, row]); if (t === "profiles") name = row.display_name; return {}; } }; return q; };
        export const createClient = () => ({ from: read, auth: { onAuthStateChange() {}, getSession: async () => ({ data: {} }), signInAnonymously: async () => ({ data: { user: { id: "u1", is_anonymous: true } } }), signInWithOtp: async () => ({}), signOut: async () => ({}) } });`,
    }),
  );
}
test("an engagement can be posted with a name and no email, where the project allows it", async ({ page }) => {
  await fakePosting(page, true);
  await open(page, "?plan=microsoft~ask-dc-water");
  await page.locator("#egp-acct").scrollIntoViewIfNeeded();
  await expect(page.locator("#egp-acct input[type=email]")).toHaveCount(0);
  await page.locator("#egp-form [name=ok]").check();
  await page.locator(".eg-do .bd-btn").click();
  await expect(page.locator(".eg-msg")).toContainText("Add the name to show");
  await page.fill("#egp-acct-quick", "J. Rivera");
  await page.locator(".eg-do .bd-btn").click();
  await expect(page.locator(".eg-msg")).toContainText("Posted.");
  const sent = await page.evaluate(() => window.SENT);
  expect(sent.map(([t]) => t)).toEqual(["profiles", "engagements"]);
  expect(sent[1][1]).toMatchObject({ company: "MSFT", ask_id: "ask-dc-water" });
  await expect(page.locator("#egp-acct")).toContainText("Posting as J. Rivera");
});
test("where the project does not allow it, the emailed link is offered", async ({ page }) => {
  await fakePosting(page, false);
  await open(page, "?plan=microsoft~ask-dc-water");
  await page.locator("#egp-acct").scrollIntoViewIfNeeded();
  await expect(page.locator("#egp-acct input[type=email]")).toBeVisible();
});
