// Behaviour changed after the design review of 2026-12-16 (docs/plans/2026-12-16-design-review.md):
// graph hover and click, the value chain key and filters, the causal map's key highlight and the Principles page.
import { expect, test } from "@playwright/test";

const node = (page, pick) =>
  page.evaluateHandle((pickSrc) => {
    const cs = [...document.querySelectorAll("#net-graph circle")].filter(
      (c) => c.__data__ && c.__data__.id && c.getAttribute("display") !== "none",
    );
    // biome-ignore lint/security/noGlobalEval: a test helper passing a small picker into the page
    return eval(pickSrc)(cs);
  }, pick.toString());
const fire = (h, type) => h.evaluate((el, t) => el.dispatchEvent(new MouseEvent(t, { bubbles: t === "click" })), type);
const dimmed = (page) =>
  page.$$eval(
    "#net-graph circle",
    (cs) =>
      cs.filter(
        (c) => c.__data__?.id && c.getAttribute("display") !== "none" && Number(c.getAttribute("opacity")) <= 0.15,
      ).length,
  );

for (const view of ["network", "proposals"]) {
  test(`${view} graph: hover waits for the pointer to rest, and a click locks the view`, async ({ page }) => {
    await page.goto(`/index.html#${view}`);
    await page.waitForSelector("#net-graph circle");
    await page.waitForLoadState("networkidle");
    const a = await node(page, (cs) =>
      cs.find((c) => c.__data__.kind !== "proposal" && c.getAttribute("opacity") !== "0"),
    );
    const before = await dimmed(page);

    // A pointer that only crosses a node restyles nothing.
    await fire(a, "mouseenter");
    await fire(a, "mouseleave");
    await page.waitForTimeout(350);
    expect(await dimmed(page)).toBe(before);

    // Resting on it lights its connections; leaving restores the graph.
    await fire(a, "mouseenter");
    await expect.poll(() => dimmed(page)).toBeGreaterThan(before);
    await fire(a, "mouseleave");
    await expect.poll(() => dimmed(page)).toBe(before);

    // A click locks the view: the rest dims and stops answering the pointer, and hovering changes nothing.
    await fire(a, "click");
    await expect(page.locator("#net-close")).toBeVisible();
    const locked = await dimmed(page);
    expect(locked).toBeGreaterThan(before);
    const off = await page.$$eval("#net-graph circle", (cs) =>
      cs
        .filter(
          (c) => c.__data__?.id && c.getAttribute("display") !== "none" && c.getAttribute("pointer-events") === "none",
        )
        .map((c) => Number(c.getAttribute("opacity"))),
    );
    expect(off.length).toBeGreaterThan(0);
    expect(off.every((o) => o <= 0.15)).toBe(true);
    const far = await node(page, (cs) => cs.find((c) => c.getAttribute("pointer-events") === "none"));
    await fire(far, "mouseenter");
    await page.waitForTimeout(300);
    expect(await dimmed(page)).toBe(locked);

    // Clicking the node again returns to the full network (no second reach).
    await fire(a, "click");
    await expect(page.locator("#net-close")).toHaveCount(0);
    expect(await dimmed(page)).toBe(before);

    // So does a click on empty space.
    await fire(a, "click");
    await expect(page.locator("#net-close")).toBeVisible();
    await page.locator("#net-graph svg").first().dispatchEvent("click");
    await expect(page.locator("#net-close")).toHaveCount(0);
  });
}

test("value chain: the key stays beside the chart, scrolls, and its tie types filter the lines", async ({ page }) => {
  await page.goto("/index.html#value-chain");
  await page.waitForSelector("#vc-flow path.vc-tie");
  const wide = page.viewportSize().width >= 1100;
  if (page.viewportSize().width <= 700) await page.locator("#vc-keyfold > summary").click();
  const key = page.locator("#vc-keyside");
  await expect(key).toBeVisible();
  await expect(page.locator("#vc-keypop")).toHaveCount(0);
  if (wide) {
    // Key and chart share the screen: side by side, tops level.
    const k = await key.boundingBox();
    const c = await page.locator("#vc-flow").boundingBox();
    expect(k.x + k.width).toBeLessThanOrEqual(c.x + 1);
    expect(Math.abs(k.y - c.y)).toBeLessThan(2);
    // A key longer than its column scrolls inside it, with the wheel.
    const fold = page.locator("#vc-keyfold");
    const room = await fold.evaluate((e) => e.scrollHeight - e.clientHeight);
    if (room > 20) {
      await fold.hover();
      const y0 = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 200);
      await expect.poll(() => fold.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
      expect(await page.evaluate(() => scrollY)).toBe(y0);
      await fold.evaluate((e) => {
        e.scrollTop = 0;
      });
    }
  }
  const shown = () =>
    page.$$eval("#vc-flow path.vc-tie", (ps) => ps.filter((p) => getComputedStyle(p).display !== "none").length);
  const all = await shown();
  const btn = page.locator(".vc-typebtn").first();
  const n = Number(await btn.locator(".vc-typen").textContent());
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  const some = await shown();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThanOrEqual(n);
  expect(some).toBeLessThan(all);
  await expect(page.locator("#vc-status")).toContainText("Showing only");
  // Choosing another type switches to it; "Show all types" restores every line.
  const second = page.locator(".vc-typebtn").nth(1);
  await second.click();
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await page.locator("#vc-typeall").click();
  expect(await shown()).toBe(all);
  await expect(page.locator(".vc-typebtn[aria-pressed='true']")).toHaveCount(0);
});

test("causal map: the Key's orange highlight is explained on the chart and can be cleared there", async ({ page }) => {
  await page.goto("/index.html#causality");
  await page.waitForSelector("#cz-graph svg");
  // One scroll bar: the timeline moves by Earlier, Later and the strip of years, with no bar of its own.
  const sc = await page.locator(".cz-scroll").evaluate((e) => ({
    y: getComputedStyle(e).overflowY,
    bar: getComputedStyle(e).scrollbarWidth,
    h: e.offsetHeight - e.clientHeight,
  }));
  expect(sc.y).toBe("hidden");
  expect(sc.bar).toBe("none");
  expect(sc.h).toBeLessThanOrEqual(2);
  // Dragging along the strip of years moves the timeline.
  const strip = page.locator("#cz-overview .cz-ov-track");
  await strip.scrollIntoViewIfNeeded();
  const t = await strip.boundingBox();
  await page.mouse.move(t.x + t.width * 0.9, t.y + 8);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width * 0.3, t.y + 8, { steps: 8 });
  await page.mouse.move(t.x + 2, t.y + 8, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.locator(".cz-scroll").evaluate((e) => e.scrollLeft)).toBeLessThan(5);
  const note = page.locator("#cz-keynote");
  await expect(note).toBeHidden();
  await page.locator("#tab-causality .vc-keychip").click();
  await page.locator("#cz-status-key .cz-keybtn").first().click();
  await page.keyboard.press("Escape");
  await expect(note).toBeVisible();
  await expect(note).toContainText("Circled in orange");
  expect(await page.locator("#cz-graph .cz-keyhi").count()).toBeGreaterThan(0);
  await page.locator("#cz-keyclear").click();
  await expect(note).toBeHidden();
  await expect(page.locator("#cz-graph .cz-keyhi")).toHaveCount(0);
});

test("a Key pop-up taller than the window scrolls with the wheel", async ({ page }) => {
  test.skip(page.viewportSize().width < 600, "wheel test is for pointer devices");
  await page.setViewportSize({ width: 1440, height: 200 });
  await page.goto("/index.html#causality");
  await page.waitForSelector("#cz-graph svg");
  await page.locator("#tab-causality .vc-keychip").click();
  const pop = page.locator("#cz-keypop");
  await expect(pop).toBeVisible();
  const room = await pop.evaluate((e) => e.scrollHeight - e.clientHeight);
  test.skip(room < 20, "the key fits this window");
  await pop.hover();
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => pop.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
});
