// Routes to labs: engagement reported outside the proxy, shown for the chosen lab with a source on every item.
import { expect, test } from "@playwright/test";

test("Routes to labs: Anthropic lists engagement reported outside the proxy, each item sourced", async ({ page }) => {
  await page.goto("/index.html#pathways");
  await page.locator('[data-lab="anthropic"]').first().click();
  const box = page.locator("#pw-engaged");
  await expect(box.locator("h4")).toContainText("Reported engagement with Anthropic outside the proxy");
  await expect(box).toContainText("not yet reviewed by a person");
  // Five shown, the rest behind "Show … earlier"; every item has a source link.
  await expect(box.locator(".pw-engaged > .pw-eng-list > li")).toHaveCount(5);
  await box.locator(".pw-eng-more > summary").click();
  const all = box.locator(".pw-eng-list li");
  const n = await all.count();
  expect(n).toBeGreaterThan(5);
  await expect(box.locator(".pw-eng-list li a.src")).toHaveCount(n);
});

test("Routes to labs: a lab searched with nothing found says so, with the date", async ({ page }) => {
  await page.goto("/index.html#pathways");
  await page.locator('[data-lab="cohere"]').first().click();
  await expect(page.locator("#pw-engaged")).toContainText(
    "No engagement with Cohere outside the proxy found in public sources (searched",
  );
});

test("People opens on its search box alone; the table appears once you search", async ({ page }) => {
  await page.goto("/index.html#people");
  await expect(page.locator("#people-search")).toBeVisible();
  await expect(page.locator("#people-table")).toBeHidden();
  await page.locator("#people-search").fill("stewardship");
  await expect(page.locator("#people-table tbody tr").first()).toBeVisible();
});
