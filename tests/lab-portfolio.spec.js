// Visual lab, portfolio overlay (lab-portfolio.js): each figure has a title, the "computed by this site" line and a
// source; the holder picker redraws them; the threshold and the lab trace work. Figure screenshots go to
// tests/screenshots/<project>/lab-*.png so every viewport and theme can be looked at.
import { expect, test } from "@playwright/test";

const IDS = ["lab-reach", "lab-chain", "lab-layers", "lab-footprint", "lab-levers"];

test("Visual lab portfolio overlay: figures, holder picker, threshold and trace", async ({ page }, info) => {
  await page.goto("/index.html#lab");
  await expect(page.locator("#lab-holder")).toBeVisible({ timeout: 15000 });
  for (const id of IDS) {
    const fig = page.locator(`#${id}`);
    if (await fig.isHidden()) continue; // the footprint figure hides itself when no company reports a footprint
    await expect(fig.locator(".fig-title")).toBeVisible();
    await expect(fig.locator(".note")).toContainText("Computed by this site, not a forecast, not advice.");
    await expect(fig.locator(".fig-src")).toContainText("Source:");
  }
  // Threshold: moving it changes the count.
  const out = page.locator("#lab-thr-o");
  await expect(out).toContainText("5%:");
  await page.locator("#lab-thr").fill("40");
  await expect(out).toContainText("40%:");
  // Holder picker: the chain and lever figures name the chosen holder.
  await page.locator("#lab-holder").selectOption("trillium-asset-management");
  await expect(page.locator("#lab-chain .fig-title")).toContainText("Trillium");
  await expect(page.locator("#lab-levers .fig-title")).toContainText("Trillium");
  await expect(page.locator('#lab-reach .lab-reach-row.on[data-h="trillium-asset-management"]')).toHaveCount(1);
  // Trace: selecting a lab lists the companies tied to it.
  await page.locator("#lab-chain .lab-node[data-lab] text").first().click();
  await expect(page.locator("#lab-chain .lab-flow-status")).toContainText("tied to");
  await expect(page.locator("#lab-chain .lab-link.on").first()).toBeAttached();
  // A table row per position.
  const n = await page.locator("#lab-chain .lab-node[data-t]").count();
  await expect(page.locator("#lab-levers tbody tr")).toHaveCount(n);
  await page.locator("#lab-holder").selectOption("calpers");
  for (const id of IDS) {
    const fig = page.locator(`#${id}`);
    if (await fig.isHidden()) continue;
    await fig.scrollIntoViewIfNeeded();
    await fig.screenshot({ path: `tests/screenshots/${info.project.name}/${id}.png` });
  }
});
