// The planner's link to Scenario modelling; seats and the game clock (sim.js);
// dataset dates (freshness.js).
import { expect, test } from "@playwright/test";

async function open(page, path) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

test("the planner sends a plan to Scenario modelling instead of computing its chances", async ({ page }) => {
  await open(page, "/index.html?plan=meta-platforms~ask-ai-training-data#planner");
  await page
    .locator('input[name="pd-rung"][value="proposal"]')
    .or(page.locator('input[name="pd-rung"]').first())
    .first()
    .check();
  await expect(page.locator("#tab-planner")).not.toContainText("Rough range");
  await page.locator("#pl-next").click();
  await expect(page.locator("#sim-h-q1")).toBeVisible();
});

test("the footer lists when each dataset was last checked", async ({ page }) => {
  await open(page, "/index.html#start");
  await page.locator(".freshness summary").click();
  await expect(page.locator(".freshness table")).toContainText("Fund-family votes");
  await expect(page.locator(".freshness table")).toContainText("Commitments ledger");
});

test("a refile at a dual-class company shows a floor in Scenario modelling, never above 100%", async ({ page }) => {
  await open(page, "/index.html?plan=META~ask-ai-training-data#simulate");
  await page.locator("#sim-list [data-test]").first().click();
  const q1 = page.locator("#sim-h-q1").locator("..");
  await expect(q1).toContainText("Dual-class control");
  const text = await q1.innerText();
  const m = /was at least ([\d.]+)%/.exec(text);
  expect(m && +m[1]).toBeLessThanOrEqual(100);
});
