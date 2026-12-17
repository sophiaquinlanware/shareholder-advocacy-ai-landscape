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

test("Risks of AI: topic boxes led by AI safety; a chip opens its evidence, rules and asks", async ({ page }) => {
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
  await page.locator("#tab-groups .pf-q").press("Enter");
  await expect(page.locator("#tab-groups .pf-card h3")).toHaveText("METR");
  await expect(page.locator("#tab-groups .pf-card")).toContainText(/evaluated/i);
  await page.goto("/index.html#investors");
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => !window.MOTION?.gliding?.());
  await page.locator("#tab-investors .pf-q").fill("Parnassus Investments");
  await expect(page.locator("#tab-investors .pf-card")).toContainText(/engaged directly/i);
});

test("profiles filter by what each works on within responsible AI", async ({ page }) => {
  await page.goto("/index.html#groups");
  await page.waitForLoadState("networkidle");
  const all = await page.locator("#tab-groups datalist option").count();
  await page.locator("#tab-groups .pf-topic").selectOption("Safety and alignment");
  const n = await page.locator("#tab-groups datalist option").count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(all);
  await page.goto("/index.html#investors");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#tab-investors .pf-topic option").nth(1)).toBeAttached();
});

test("Risks of AI governance coverage: least governed first, toggles recompute, a row opens its instruments", async ({
  page,
}) => {
  await page.goto("/index.html#topics");
  await page.waitForLoadState("networkidle");
  await page.locator('#tab-topics [data-view="heat"]').click();
  const rows = page.locator("#tab-topics .cv-row");
  // Opens on Regulation: binding and non-binding, the unregulated risks first (owner, 2026-12-17).
  await expect(rows).toHaveCount(41);
  await expect(page.locator('#tab-topics [data-cv-view="regulation"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#tab-topics .cv-h span")).toHaveText(["Binding", "Non-binding"]);
  await expect(page.locator("#tab-topics .cv-band").first()).toContainText("No regulation on record");
  await expect(page.locator("#tab-topics .cv-band").last()).toContainText("Binding regulation");
  // Engagement: public and private, and who, the least engaged risks first.
  await page.locator('#tab-topics [data-cv-view="engagement"]').click();
  await expect(rows).toHaveCount(41);
  await expect(page.locator("#tab-topics .cv-who")).toHaveText(["Public", "Private"]);
  await expect(page.locator("#tab-topics .cv-h span")).toHaveText(["Governments", "Companies", "Investors"]);
  await expect(page.locator("#tab-topics .cv-band").first()).toContainText("No engagement on record");
  await page.locator('#tab-topics [data-cv-group="category"]').click();
  // Rows are the 41 risks under their 7 category headings, gaps first within each category.
  await expect(rows).toHaveCount(41);
  await expect(page.locator("#tab-topics .cv-grp")).toHaveCount(7);
  await expect(page.locator("#tab-topics [data-cv-rows]")).toHaveCount(0);
  const groups = await page.locator("#tab-topics .cv-table tbody tr").evaluateAll((trs) => {
    const out = [];
    for (const r of trs) {
      if (r.classList.contains("cv-grp")) out.push([]);
      else out[out.length - 1].push(["gap", "inv", "law", "both"].findIndex((k) => r.querySelector(`.cv-stand-${k}`)));
    }
    return out;
  });
  for (const g of groups) expect(g).toEqual([...g].sort((a, b) => a - b));
  await expect(page.locator("#tab-topics .cv-sum")).toHaveCount(0);
  // The jurisdiction and status toggles recompute the counts.
  const before = await page.locator("#tab-topics .cv-n").allInnerTexts();
  await page.locator('#tab-topics [data-cv-jurisdiction="Any"]').click();
  await expect(page.locator('#tab-topics [data-cv-jurisdiction="Any"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('#tab-topics [data-cv-status="all"]').click();
  const after = await page.locator("#tab-topics .cv-n").allInnerTexts();
  expect(after).not.toEqual(before);
  // A row opens every instrument behind it, grouped by type, with links.
  await page.locator("#tab-topics .cv-row th").first().click();
  const panel = page.locator("#cv-panel");
  await expect(panel).toBeVisible();
  await expect(panel.locator("h5")).toHaveCount(4);
  // Hovering a cell lists its instruments.
  await page.locator("#tab-topics .cv-c").last().hover();
  await expect(page.locator("#cv-tip")).toBeVisible();
  await page.locator("#cv-panel [data-cv-close]").click();
  await expect(panel).toBeHidden();
  // The raw tables can be downloaded.
  await expect(page.locator('#tab-topics a[href*="inventory/instruments.csv"]')).toHaveCount(1);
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
  await page.locator("#tab-topics .tp-chip").first().click();
  await page.locator("#tab-topics .tp-czlink").first().click();
  await expect(page).toHaveURL(/#causality/);
  await expect(page.locator("#cz-panel h3")).toBeVisible();
});
