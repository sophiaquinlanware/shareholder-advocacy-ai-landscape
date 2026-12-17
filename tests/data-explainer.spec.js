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

test("The data is a tab of the site: black under the menu, and the other tabs still work", async ({ page }) => {
  await page.goto("/");
  const tab = page.locator("#gbtn-data");
  await expect(tab).toHaveText("The data");
  await tab.click();
  await expect(page).toHaveURL(/#data$/);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  const frame = page.frameLocator("#data-frame");
  await expect(frame.locator("h1")).toHaveText("It starts with public documents");
  await expect(frame.getByRole("link", { name: "Back to the site" })).toHaveCount(0);
  await frame.locator("#next").click();
  await expect(frame.locator("h1")).toHaveText("Records are sorted into files");
  // The menu and the figure fill the window exactly: nothing to scroll, no white.
  const fit = () =>
    page.evaluate(() => {
      const f = document.getElementById("data-frame").getBoundingClientRect();
      return [f.left, f.right - document.documentElement.getBoundingClientRect().right, f.bottom - innerHeight].map(
        (n) => Math.abs(Math.round(n)),
      );
    });
  await expect.poll(async () => Math.max(...(await fit()))).toBeLessThanOrEqual(2);
  await page.locator("#gbtn-about").click();
  await expect(page.locator("#tab-about")).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(page.locator(".site-footer")).toBeVisible();
});

test("the section names keep clear gaps on one line", async ({ page }) => {
  test.skip(page.viewportSize().width < 900, "on phones the menu scrolls sideways");
  for (const width of [1100, 1280, 1440, 2000]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/index.html?w=${width}#about`);
    await page.evaluate(() => document.fonts.ready);
    const gaps = () =>
      page.$$eval(".tabs .tab-row button", (bs) => {
        const text = bs.map((b) => {
          const r = document.createRange();
          r.selectNodeContents(b);
          return r.getBoundingClientRect();
        });
        return Math.min(...text.slice(1).map((t, i) => (t.top === text[0].top ? t.left - text[i].right : -1)));
      });
    await expect.poll(gaps, { message: `at ${width}px` }).toBeGreaterThanOrEqual(width >= 1280 ? 26 : 18);
  }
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
