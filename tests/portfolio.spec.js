// Your portfolio on the value chain: parsing a pasted list, marking holdings on the chart, and the summaries.
import { expect, test } from "@playwright/test";

test("Portfolio overlay: a pasted list is matched, marked on the chart and summarised by stage", async ({ page }) => {
  await page.goto("/index.html#value-chain");
  await expect(page.locator("#vc-flow g.vc-co").first()).toBeAttached({ timeout: 15000 });
  await page.locator("#vc-port > summary").click();
  await page
    .locator("#vc-port-in")
    .fill(
      "Ticker, weight, manager\nMSFT, 6, Manager A\nNvidia Corp, 3, Manager A\nTaiwan Semiconductor, 1\nAcme Private Co, 2",
    );
  await page.locator("#vc-port-go").click();
  // Three of four rows match (by ticker, by name with a suffix, by an alias); the fourth is listed as not in the model.
  await expect(page.locator(".vc-port-sum")).toContainText("3 holdings in the model, 1 not (17% of the list)");
  await expect(page.locator("#vc-flow circle.vc-held")).toHaveCount(3);
  // Nvidia supplies chips to Microsoft and TSMC manufactures for Nvidia: ties between holdings are marked.
  expect(await page.locator("#vc-flow path.vc-tie-mine").count()).toBeGreaterThanOrEqual(2);
  const stage = page.locator(".vc-port-stage");
  await expect(stage.locator("tbody tr").first()).toContainText("Chips and hardware");
  await expect(stage.locator("tbody tr").first()).toContainText("33%");
  await expect(page.locator(".vc-port-labs li").first()).toBeVisible();
  await expect(page.locator(".vc-port-res")).toContainText("Not investment advice");
  // Kept on this device across a reload, and cleared on request.
  await page.reload();
  await page.locator("#vc-port > summary").click();
  await expect(page.locator(".vc-port-sum")).toContainText("3 holdings in the model");
  await page.locator("#vc-port-clear").click();
  await expect(page.locator(".vc-port-sum")).toHaveCount(0);
  await expect(page.locator("#vc-flow circle.vc-held")).toHaveCount(0);
});

test("Portfolio parser: ticker lines, names with weights and managers, and numeric tickers", async ({ page }) => {
  await page.goto("/index.html#value-chain");
  await page.waitForFunction(() => window.VC_PORTFOLIO);
  const rows = await page.evaluate(() =>
    window.VC_PORTFOLIO.parse("NVDA MSFT TSM\nMicrosoft Corp, $12m, Mgr A\n2330, 3"),
  );
  expect(rows.map((r) => r.raw)).toEqual(["NVDA", "MSFT", "TSM", "Microsoft Corp", "2330"]);
  expect(rows[3]).toEqual({ raw: "Microsoft Corp", weight: 12000000, manager: "Mgr A" });
  expect(rows[4].weight).toBe(3);
});
