// Listed labs: file directly, and Safety asks (alignment.js).
import { expect, test } from "@playwright/test";

test("listed labs show who controls the vote, how to file and a planner link", async ({ page }) => {
  await page.goto("/index.html#listed-labs");
  await page.waitForLoadState("networkidle");
  const el = page.locator("#tab-listed-labs");
  await expect(el.locator("h2")).toHaveText("Frontier labs you can file at");
  await expect(el.locator(".al-lab")).toHaveCount(2);
  await expect(el.locator(".al-lab").first()).toContainText("Who controls the vote");
  await expect(el.locator(".al-lab").first()).toContainText("February 1 and March 3, 2027");
  await expect(el.locator(".al-lab a.bd-btn").first()).toHaveAttribute("href", /plan=anthropic~/);
  await expect(el).toContainText("Labs reachable only through others");
});

test("safety asks list sources, precedents, exclusion risk and labelled example wording", async ({ page }) => {
  await page.goto("/index.html#asks");
  await page.waitForLoadState("networkidle");
  const el = page.locator("#tab-asks");
  await expect(el.locator(".al-ask")).toHaveCount(9);
  const board = el.locator("#ask-board-oversight");
  await expect(board).toContainText("9.70%");
  await expect(board).toContainText("Written by this site as an illustration");
  await expect(el.locator("#ask-safety-framework")).toContainText("None found in SEC full-text search");
});

test("Effects of AI: topic boxes led by AI safety; a chip opens its evidence, rules and asks", async ({ page }) => {
  await page.goto("/index.html#topics");
  await page.waitForLoadState("networkidle");
  const card = page.locator("#tab-topics .tp-card").first();
  await expect(card.locator("h3")).toContainText("AI safety and alignment of frontier models");
  await card.locator(".tp-chip").first().click();
  const box = card.locator(".tp-more");
  await expect(box).toBeVisible();
  await expect(box).toContainText("Evidence");
  await expect(box.locator("a.src").first()).toHaveAttribute("href", /^https:\/\//);
  await expect(card.locator(".tp-chip").first()).toHaveAttribute("aria-expanded", "true");
});

test("Stakeholder network: research and advocacy group and investor profiles open on a click", async ({ page }) => {
  await page.goto("/index.html#groups");
  await page.waitForLoadState("networkidle");
  await page.locator("#tab-groups .pf-q").fill("METR");
  await page.locator("#tab-groups .pf-item", { hasText: "METR" }).first().click();
  await expect(page.locator("#tab-groups .pf-card h3")).toHaveText("METR");
  await expect(page.locator("#tab-groups .pf-card")).toContainText(/evaluated/i);
  await page.goto("/index.html#investors");
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  await page.locator("#tab-investors .pf-item", { hasText: "Parnassus Investments" }).first().click();
  await expect(page.locator("#tab-investors .pf-card")).toContainText(/engaged directly/i);
});

test("profiles filter by what each works on within responsible AI", async ({ page }) => {
  await page.goto("/index.html#groups");
  await page.waitForLoadState("networkidle");
  const all = await page.locator("#tab-groups .pf-item").count();
  await page.locator("#tab-groups .pf-topic").selectOption("Safety and alignment");
  const n = await page.locator("#tab-groups .pf-item").count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(all);
  await page.goto("/index.html#investors");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#tab-investors .pf-topic option").nth(1)).toBeAttached();
});

test("Effects of AI heatmap: one row per effect, in named groups, and a row opens its record", async ({ page }) => {
  await page.goto("/index.html#topics");
  await page.waitForLoadState("networkidle");
  await page.locator('#tab-topics [data-view="heat"]').click();
  const rows = page.locator("#tab-topics .tp-heat-row");
  expect(await rows.count()).toBeGreaterThan(30);
  await expect(page.locator("#tab-topics .tp-heat-group").first()).toContainText(
    "AI safety and alignment of frontier models",
  );
  await expect(page.locator("#tab-topics .tp-heat-table thead")).not.toContainText("Evidence");
  // Totals by area: one row per area plus All areas.
  await expect(page.locator("#tab-topics .tp-cov-all")).toContainText("All areas");
  await rows.first().click();
  await expect(page.locator("#tab-topics .tp-heat-more")).toContainText("What has been done");
});

test("About lists every site the data cites, and the overview pages used to find records", async ({ page }) => {
  await page.goto("/index.html#about");
  await page.waitForLoadState("networkidle");
  await page.locator("#fold-cited > summary").click();
  const box = page.locator("#ab-cited");
  await expect(box).toContainText("sec.gov");
  await expect(box).toContainText("Timeline of AI policy");
});

test("an effect's rule opens its event in AI governance", async ({ page }) => {
  await page.goto("/index.html#topics");
  await page.waitForLoadState("networkidle");
  await page.locator('#tab-topics [data-view="heat"]').click();
  await page.locator("#tab-topics .tp-heat-row").first().click();
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  await page.locator("#tab-topics .tp-czlink").first().click();
  await expect(page).toHaveURL(/#causality/);
  await expect(page.locator("#cz-panel h3")).toBeVisible();
});
