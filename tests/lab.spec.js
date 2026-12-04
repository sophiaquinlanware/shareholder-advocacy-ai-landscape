// Visual lab: six self-contained figures, each with a title and source, and the controls that change them.
import { expect, test } from "@playwright/test";

test("Visual lab: every figure has a title and a source, and its controls work", async ({ page }) => {
  await page.goto("/index.html#lab");
  const ids = ["lab-terrain", "lab-credit", "lab-horizon", "lab-frontier", "lab-chord", "lab-waffle"];
  for (const id of ids) {
    const fig = page.locator(`#${id}`);
    await expect(fig.locator(".fig-title")).toBeVisible({ timeout: 15000 });
    await expect(fig.locator(".fig-src")).toContainText("Source:");
  }
  // Terrain: flatten toggles the side-by-side view.
  const flat = page.locator("#lab-terrain .lab-flat");
  const wasHidden = await flat.isHidden();
  await page.locator('#lab-terrain [data-tv="flat"]').click();
  await expect(flat).toBeVisible({ visible: wasHidden });
  // Credit: one list item per marker, each with a source link.
  const n = await page.locator("#lab-credit .lab-evmark").count();
  await expect(page.locator("#lab-credit .lab-events li")).toHaveCount(n);
  await expect(page.locator("#lab-credit .lab-events li a.src").first()).toBeVisible();
  // Chord: choosing a kind lists its connections.
  await page.locator("#lab-chord .lab-cgrp text").first().click();
  await expect(page.locator("#lab-chord .lab-chord-list li").first()).toBeVisible();
  // Waffle: switching company redraws the grids with 100 squares each.
  await page.locator("#lab-waffle [data-t]").nth(1).click();
  await expect(page.locator("#lab-waffle .lab-waffle-g").first().locator("span")).toHaveCount(100);
});
