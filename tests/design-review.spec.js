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
    expect(c.x + c.width).toBeLessThanOrEqual(k.x + 1); // the key is on the right (owner, 2026-12-17)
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

test("value chain: the key closes, gives the chart its room, and opens again", async ({ page }) => {
  await page.goto("/index.html#value-chain");
  await page.waitForSelector("#vc-flow path.vc-tie");
  const wide = page.viewportSize().width >= 1100;
  const summary = page.locator("#vc-keyfold > summary");
  const type = page.locator(".vc-typebtn").first();
  const svgW = () => page.locator("#vc-flow svg").evaluate((e) => e.getBoundingClientRect().width);
  if (!wide) await summary.click();
  await expect(type).toBeVisible();
  const before = await svgW();
  // A filter left on when the key closes is named on the closed strip.
  await type.click();
  await summary.click();
  await expect(type).toBeHidden();
  await expect(page.locator("#vc-keynow")).toContainText("Showing only");
  if (wide) await expect.poll(svgW).toBeGreaterThan(before + 200);
  expect(await page.locator("#vc-flow path.vc-type-off").count()).toBeGreaterThan(0);
  // The keyboard opens it again.
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(type).toBeVisible();
  if (wide) await expect.poll(svgW).toBeLessThan(before + 2);
});

test("value chain: with a company open, the whole chart fits beside its text and the key comes back after", async ({
  page,
}) => {
  test.skip(page.viewportSize().width < 1100, "the text sits beside the chart on wide screens only");
  await page.goto("/index.html#value-chain");
  await page.waitForSelector("#vc-flow g.vc-co");
  await page.evaluate(() =>
    [...document.querySelectorAll("#vc-flow g.vc-co")]
      .find((g) => g.textContent.includes("Apple"))
      .dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await expect(page.locator("#vc-panel.vc-side")).toContainText("Apple");
  await expect(page.locator("#vc-keyfold")).not.toHaveAttribute("open", "");
  await expect(page.locator(".vc-keyhue-in")).toBeVisible();
  const spare = () => page.locator(".vc-chartbox").evaluate((e) => e.scrollWidth - e.clientWidth);
  await expect.poll(spare).toBeLessThanOrEqual(1);
  const panel = await page.locator("#vc-panel").boundingBox();
  const chart = await page.locator("#vc-flow").boundingBox();
  expect(panel.x + panel.width <= chart.x + 1 || chart.x + chart.width <= panel.x + 1).toBe(true);
  expect(await page.locator("#vc-flow g.vc-co.vc-off").count()).toBeGreaterThan(0); // the trace stays lit
  await page.locator(".vc-side-close").click();
  await expect(page.locator("#vc-keyfold")).toHaveAttribute("open", "");
  await expect.poll(spare).toBeLessThanOrEqual(1);
  await expect(page.locator("#vc-flow g.vc-co.vc-off")).toHaveCount(0);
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
  // The key sits above the map, so both are in view; phones open it first. Its line samples are long enough to read.
  const fold = page.locator("#cz-keyfold");
  if (page.viewportSize().width <= 700) await fold.locator("summary").click();
  const kb = await fold.boundingBox();
  const gb = await page.locator("#cz-graph").boundingBox();
  expect(kb.y + kb.height).toBeLessThanOrEqual(gb.y + 1);
  expect((await fold.locator(".cz-kline").first().boundingBox()).width).toBeGreaterThanOrEqual(50);
  await page.locator("#cz-status-key .cz-keybtn").first().click();
  await fold.locator("summary").click();
  await expect(note).toBeVisible();
  await expect(note).toContainText("Circled in orange");
  expect(await page.locator("#cz-graph .cz-keyhi").count()).toBeGreaterThan(0);
  await page.locator("#cz-keyclear").click();
  await expect(note).toBeHidden();
  await expect(page.locator("#cz-graph .cz-keyhi")).toHaveCount(0);
});

test("causal map: the timeline ends just after its last event", async ({ page }) => {
  await page.goto("/index.html#causality");
  await page.waitForSelector("#cz-graph svg");
  const spare = await page.evaluate(() => {
    const svg = document.querySelector("#cz-graph svg");
    const xs = [...svg.querySelectorAll("circle")].map((c) => c.getBoundingClientRect().right);
    return svg.getBoundingClientRect().right - Math.max(...xs);
  });
  expect(spare).toBeGreaterThanOrEqual(0);
  expect(spare).toBeLessThan(60);
});

test("Governance gaps: the same number is the same color in every column, and the two screens agree", async ({
  page,
}) => {
  await page.goto("/index.html#topics");
  await page.locator('#tab-topics [data-view="heat"]').click();
  await page.waitForSelector("#tab-topics .cv-row");
  for (const j of ["US", "Any"]) {
    await page.locator(`#tab-topics [data-cv-jurisdiction="${j}"]`).click();
    const cells = await page.$$eval("#tab-topics .cv-c", (tds) =>
      tds.map((td) => [td.textContent.trim(), getComputedStyle(td).backgroundColor]),
    );
    const byN = new Map();
    for (const [n, c] of cells) byN.set(n, (byN.get(n) || new Set()).add(c));
    for (const [n, colors] of byN) expect([n, colors.size]).toEqual([n, 1]);
  }
  // Every win is one of the investor actions, and every law is counted once, so the two screens always agree.
  const read = () =>
    page.$$eval("#tab-topics .cv-row", (trs) =>
      Object.fromEntries(
        trs.map((r) => [r.dataset.cvArea, [...r.querySelectorAll(".cv-c")].map((td) => Number(td.textContent))]),
      ),
    );
  const worked = await read();
  await page.locator('#tab-topics [data-cv-view="all"]').click();
  const all = await read();
  for (const [id, [penalty, other, agreed, majority]] of Object.entries(worked)) {
    expect(penalty + other).toBe(all[id][0]);
    expect(agreed + majority).toBeLessThanOrEqual(all[id][3]);
  }
  expect(Object.values(worked).some(([, , agreed, majority]) => agreed + majority > 0)).toBe(true);
  // The table fits its frame without sideways scrolling.
  const over = await page.locator("#tab-topics .cv-wrap .table-wrap").evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
});

test("the site title never shows below the menu while the page scrolls", async ({ page }) => {
  await page.goto("/index.html#about");
  await page.waitForLoadState("networkidle");
  for (const y of [60, 120, 180, 220, 260]) {
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y);
    await page.waitForTimeout(150);
    const shown = await page.evaluate(() => {
      const menu = document.querySelector(".tabs").getBoundingClientRect();
      const head = document.querySelector(".site-header");
      const title = head.querySelector("h1").getBoundingClientRect();
      const clipped = getComputedStyle(head).overflowY === "clip";
      return (clipped ? Math.min(title.bottom, head.getBoundingClientRect().bottom) : title.bottom) - menu.bottom;
    });
    expect(shown, `at ${y}px`).toBeLessThanOrEqual(0);
  }
});

for (const view of ["network", "proposals"]) {
  test(`${view} graph: the open key is a square box from top to bottom, and no text overlaps`, async ({ page }) => {
    test.skip(page.viewportSize().width < 900, "on phones the key opens below the graph");
    for (const width of [1000, 1440, 2000]) {
      await page.setViewportSize({ width, height: 950 });
      await page.goto(`/index.html?w=${width}#${view}`);
      await page.waitForSelector("#net-graph text.col", { state: "attached", timeout: 60000 });
      await page.locator("#net-key-btn").click();
      const look = () =>
        page.evaluate(() => {
          const band = document.getElementById("net-graph").getBoundingClientRect();
          const key = document.getElementById("net-figcap");
          const k = key.getBoundingClientRect();
          const items = [
            ...document.querySelectorAll("#net-graph text.col, #net-graph text.eff, #net-graph .eff-title"),
            ...document.querySelectorAll("#net-panel .net-hint > *"),
            key,
          ]
            .map((e) => ({ name: e.id || e.textContent, r: e.getBoundingClientRect() }))
            .filter((e) => e.r.width);
          const hits = [];
          items.forEach((a, i) => {
            for (const b of items.slice(i + 1))
              if (
                a.r.left < b.r.right - 1 &&
                b.r.left < a.r.right - 1 &&
                a.r.top < b.r.bottom - 1 &&
                b.r.top < a.r.bottom - 1
              )
                hits.push(`${a.name} over ${b.name}`);
          });
          const edges = [k.left - band.left, k.top - band.top, band.bottom - k.bottom].map((n) =>
            Math.abs(Math.round(n)),
          );
          return { hits, edges, corner: getComputedStyle(key).borderRadius };
        });
      await expect
        .poll(look, { message: `at ${width}px`, timeout: 8000 })
        .toEqual({ hits: [], edges: [0, 0, 0], corner: "0px" });
      // Choosing a company zooms in and opens its details: still no text over text.
      if (width === 1440) {
        await page.evaluate(() => window.focusNetworkNode("co-MSFT"));
        await expect(page.locator("#net-panel")).toContainText("Microsoft");
        await page.waitForTimeout(1500);
        expect((await look()).hits).toEqual([]);
      }
    }
  });
}

test("a Key pop-up taller than the window scrolls with the wheel", async ({ page }) => {
  test.skip(page.viewportSize().width < 600, "wheel test is for pointer devices");
  await page.setViewportSize({ width: 1440, height: 200 });
  await page.goto("/index.html#topics");
  await page.locator('#tab-topics [data-view="heat"]').click();
  await page.locator("#tab-topics .vc-keychip").click();
  const pop = page.locator("#cv-keypop");
  await expect(pop).toBeVisible();
  const room = await pop.evaluate((e) => e.scrollHeight - e.clientHeight);
  test.skip(room < 20, "the key fits this window");
  await pop.hover();
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => pop.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
});
