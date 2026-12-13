// Value chain company view: suppliers, customers and competitors of one company.
import { expect, test } from "@playwright/test";

test("Value chain company view: suppliers, customers and competitors, and moving to another company", async ({
  page,
}) => {
  await page.goto("/index.html#value-chain");
  const box = page.locator("#vc-company");
  await expect(box.locator(".vc-cv-mid h3")).toHaveText("Microsoft", { timeout: 15000 });
  // Both sides list ties with a source link; the company itself is marked among its competitors.
  await expect(box.locator(".vc-cv-side").first().locator(".vc-cv-row").first()).toBeVisible();
  await expect(box.locator(".vc-cv-side").last().locator(".vc-cv-row a.src").first()).toBeVisible();
  await expect(box.locator(".vc-cv-peer.me")).toHaveCount(1);
  // The picker and any name move the view to that company.
  await box.locator("#vc-cv-sel").selectOption("nvidia");
  await expect(box.locator(".vc-cv-mid h3")).toHaveText("Nvidia");
  await box.locator(".vc-cv-side").first().locator("[data-cv-co]").first().click();
  await expect(box.locator(".vc-cv-mid h3")).not.toHaveText("Nvidia");
  // Choosing a company in the chart above opens it here too.
  await box.locator("#vc-cv-sel").selectOption("microsoft");
  await expect(box.locator(".vc-cv-mid h3")).toHaveText("Microsoft");
  await page.evaluate(() => {
    const g = [...document.querySelectorAll("#vc-flow g.vc-co")].find(
      (n) => window.d3.select(n).datum()[0] === "nvidia",
    );
    g.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await expect(box.locator(".vc-cv-mid h3")).toHaveText("Nvidia");
});
