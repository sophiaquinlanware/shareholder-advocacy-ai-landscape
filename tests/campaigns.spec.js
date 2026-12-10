// Engagement timelines, the commitments ledger and the SEC's step back from exclusions (campaigns.js, planner.js, sim.js).
import { expect, test } from "@playwright/test";

async function open(page, path) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

test("a company profile shows its engagement timeline and commitments ledger, each step sourced", async ({ page }) => {
  await open(page, "/index.html#company");
  await page.locator("#co-q").fill("Walt Disney (DIS)");
  await page.locator("#co-q").press("Enter");
  const slot = page.locator("#co-body .campaigns-slot");
  await expect(slot).toContainText("Engagement timeline");
  await expect(slot).toContainText("Withdrawn after a company commitment");
  await expect(slot.locator(".cp-ladder").first()).toBeVisible();
  await expect(slot.locator(".cp-states li").first().locator("a.src, .unverified")).toHaveCount(1);
  await expect(slot).toContainText("Commitments ledger");
  await expect(slot.locator(".cp-ledger")).toContainText("Delivered");
});

test("Results fold under Every AI proposal: #outcomes opens it with the ladder and the field figures", async ({
  page,
}) => {
  await open(page, "/index.html#outcomes");
  await expect(page.locator("#tab-feed")).toBeVisible();
  await expect(page.locator("#fold-outcomes")).toHaveAttribute("open", "");
  const box = page.locator("#tab-outcomes .cp-outcomes");
  await expect(box).toContainText("Withdrawn after a company commitment");
  await expect(box).toContainText("Commitments ledger, all companies");
  await expect(box).toContainText("Glass Lewis");
});

test("the planner shows the ladder for the chosen ask and the SEC's role in exclusions", async ({ page }) => {
  await open(page, "/index.html?plan=verisk-analytics~ask-ai-oversight-reporting#planner");
  await page.waitForSelector("#pl-out h3, #pl-out .pl-empty");
  await expect(page.locator("#pl-out .campaigns-slot")).toContainText("The engagement ladder here");
  const time = page.locator("#pl-h-time").locator("..");
  await expect(time).toContainText("SEC review if the company excludes your proposal");
  await expect(time).toContainText("until the Division announces otherwise");
  await expect(time).toContainText("$2,000 of shares held for 3 years");
});

test("fund family votes are a fold under Every AI proposal, not a tab", async ({ page }) => {
  await open(page, "/index.html#votes");
  await expect(page.locator("#tabbtn-votes")).toHaveCount(0);
  await expect(page.locator("#tab-feed")).toBeVisible();
  await expect(page.locator("#fold-votes")).toHaveAttribute("open", "");
  await expect(page.locator("#tab-votes h2")).toBeVisible();
  // The folds stay with Every AI proposal.
  await open(page, "/index.html#upcoming");
  await expect(page.locator("#fold-votes")).toBeHidden();
});

test("company profiles open with no company picked and no filters", async ({ page }) => {
  await open(page, "/index.html#company");
  await expect(page.locator("#co-pick")).toHaveValue("");
  await expect(page.locator("#co-role")).toHaveValue("");
  await expect(page.locator("#co-body")).toContainText("Or open a company from the Stakeholder graph");
  await page.locator("#co-q").fill("microsoft");
  await page.locator("#co-q").press("Enter");
  await expect(page.locator("#co-q")).toHaveValue("Microsoft (MSFT)");
  await page.locator("#tabbtn-investors").click();
  await page.locator("#tabbtn-company").click();
  await expect(page.locator("#co-pick")).toHaveValue("");
  await expect(page.locator("#co-q")).toHaveValue("");
});
