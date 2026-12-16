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

// The details panel opens on the side away from the clicked company, so it never covers it (owner, 2026-12-15).
test("Value chain details panel opens away from the clicked company", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("phone"), "phones show the panel as a sheet along the bottom");
  await page.goto("/index.html#value-chain");
  await page.waitForSelector("#vc-flow g.vc-co", { timeout: 15000 });
  for (const [id, side] of [
    ["palantir-technologies", "left"],
    ["tsmc", "right"],
  ]) {
    await page.evaluate((id) => {
      const g = [...document.querySelectorAll("#vc-flow g.vc-co")].find((n) => window.d3.select(n).datum()[0] === id);
      g.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }, id);
    await expect(page.locator("#vc-panel.vc-side")).toBeVisible();
    await page.waitForTimeout(400);
    const r = await page.evaluate((id) => {
      const g = [...document.querySelectorAll("#vc-flow g.vc-co")].find((n) => window.d3.select(n).datum()[0] === id);
      const a = g.querySelector("circle").getBoundingClientRect();
      const q = document.getElementById("vc-panel").getBoundingClientRect();
      const b = document.getElementById("vc-flow").getBoundingClientRect();
      return { a: [a.left, a.right], q: [q.left, q.right], b: [b.left, b.right], w: innerWidth };
    }, id);
    // Panel on the expected half, not over the company, and the company inside the visible chart.
    expect(side === "left" ? r.q[1] < r.w / 2 : r.q[0] > r.w / 2).toBe(true);
    expect(r.a[1] <= r.q[0] || r.a[0] >= r.q[1]).toBe(true);
    expect(r.a[0] >= r.b[0] && r.a[1] <= r.b[1]).toBe(true);
  }
});
