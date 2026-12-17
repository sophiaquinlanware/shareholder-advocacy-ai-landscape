import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The teaching page (docs/data-explainer, published as /how-the-data-works.html).
test("how the data works: every step draws, and a fact opens as JSON", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/how-the-data-works.html");
  const graph = JSON.parse(readFileSync("data/graph.json", "utf8"));
  for (let s = 1; s <= 6; s++) {
    await expect(page.locator(`[data-step="${s}"]`)).toHaveAttribute("aria-current", "step");
    const drawn = await page.evaluate(() => {
      const c = document.getElementById("c");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return { n, sized: Math.abs(c.width / devicePixelRatio - c.getBoundingClientRect().width) < 2 };
    });
    expect(drawn.sized).toBe(true);
    expect(drawn.n).toBeGreaterThan(5000);
    if (s === 5)
      await expect(page.locator("h1")).toContainText(
        `${graph.nodes.length.toLocaleString("en-US")} records, ${graph.edges.length.toLocaleString("en-US")} relationships`,
      );
    if (s < 6) await page.click("#next");
  }
  await page.focus("#c");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#side pre")).toContainText('"relation"');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("the section menu links to the teaching page, and it links back", async ({ page }) => {
  await page.goto("/");
  const link = page.locator(".tabs a.tab-link");
  await expect(link).toHaveText("The data");
  // Arrow keys still move between the tabs only.
  await expect(page.locator('.tabs [role="tablist"] a')).toHaveCount(0);
  await link.click();
  await expect(page).toHaveURL(/how-the-data-works\.html/);
  await page.getByRole("link", { name: "Back to the site" }).click();
  await expect(page.locator("#gbtn-about")).toBeVisible();
});

test("the data page's key lists every type and defines every relation in use", async ({ page }) => {
  await page.goto("/how-the-data-works.html#5");
  const graph = JSON.parse(readFileSync("data/graph.json", "utf8"));
  await page.click("#openkey");
  await expect(page.locator("#key .types li")).toHaveCount(new Set(graph.nodes.map((n) => n.type)).size);
  const lines = await page.locator("#key details li").allTextContents();
  expect(lines.length).toBe(new Set(graph.edges.map((e) => e.relation)).size);
  expect(lines.filter((l) => /: $/.test(l))).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#key")).toBeHidden();
});
