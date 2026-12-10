// The planner's pointer to Scenario modelling and the ask designer (planner-tools.js); seats and the game clock (sim.js);
// dataset dates (freshness.js).
import { expect, test } from "@playwright/test";

async function open(page, path) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

test("the planner points to Scenario modelling for the support range instead of computing it", async ({ page }) => {
  await open(page, "/index.html?plan=meta-platforms~ask-ai-training-data#planner");
  const card = page.locator("#pt-h-fc").locator("..");
  await expect(page.locator("#pt-h-fc")).toHaveText("How likely is this to pass?");
  await expect(card).toContainText("Latest vote on this ask at Meta");
  await expect(card).not.toContainText("Rough range");
  await expect(page.locator(".pt-log")).toHaveCount(0);
  const go = card.locator(".pt-model");
  await expect(go).toHaveAttribute("href", "?plan=META~ask-ai-training-data#simulate");
  await go.click();
  await expect(page.locator("#sim-h-q1")).toBeVisible();
});

test("the ask designer places wording and lists past proposals without judging", async ({ page }) => {
  await open(page, "/index.html?plan=meta-platforms~ask-ai-training-data#planner");
  await page
    .locator("#pt-ask-text")
    .fill("Resolved: shareholders request that the company cease using user data to train AI models.");
  await page.locator("#pt-ask-go").click();
  await expect(page.locator("#pt-ask-out")).toContainText("Main request reads as operational mandate");
  await expect(page.locator("#pt-ask-out")).toContainText("Past proposals for comparison");
  await page
    .locator("#pt-ask-text")
    .fill("Resolved: shareholders request a report on how the company assesses risks from AI.");
  await page.locator("#pt-ask-go").click();
  await expect(page.locator("#pt-ask-out")).toContainText("Main request reads as disclosure request");
});

test("the footer lists when each dataset was last checked", async ({ page }) => {
  await open(page, "/index.html#start");
  await page.locator(".freshness summary").click();
  await expect(page.locator(".freshness table")).toContainText("Fund-family votes");
  await expect(page.locator(".freshness table")).toContainText("Commitments ledger");
});

test("the ask designer leaves filers critical of ESG out of its support span, and needs text", async ({ page }) => {
  await open(page, "/index.html?plan=meta-platforms~ask-ai-training-data#planner");
  await page.locator("#pt-ask-go").click();
  await expect(page.locator("#pt-ask-out")).toContainText("Write or paste a resolved clause first");
  await page.locator("#pt-ask-text").fill("Resolved: shareholders request a report on AI data usage oversight.");
  await page.locator("#pt-ask-go").click();
  await expect(page.locator("#pt-ask-out")).toContainText("filed by a filer critical of ESG");
  await expect(page.locator("#pt-ask-out")).toContainText("leaving out filers critical of ESG");
});

test("a refile at a dual-class company shows a floor in Scenario modelling, never above 100%", async ({ page }) => {
  await open(page, "/index.html?plan=META~ask-ai-training-data#simulate");
  const q1 = page.locator("#sim-h-q1").locator("..");
  await expect(q1).toContainText("Dual-class control");
  const text = await q1.innerText();
  const m = /was at least (\d+)%/.exec(text);
  expect(m && +m[1]).toBeLessThanOrEqual(100);
});
