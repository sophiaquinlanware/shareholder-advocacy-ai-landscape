// A proposal's stream in the Proposals graph, and the value chain's light-up order and width scale.
import { expect, test } from "@playwright/test";

test("a proposal lights its whole stream: filers, the coalition that engaged the company, the network above it", async ({
  page,
}) => {
  await page.goto("/index.html#proposals");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.focusNetworkNode("googl-2026-ai-board-oversight"));
  const s = await page.evaluate(() => window.netStreamOf("googl-2026-ai-board-oversight"));
  expect(s).toContain("Parnassus Investments");
  expect(s).toContain("Valuing Water Finance Initiative");
  expect(s).toContain("Ceres");
  expect(s).toContain("Alphabet");
  // A filer's coalition that never engaged Alphabet stays out.
  const t = await page.evaluate(() => window.netStreamOf("msft-2023-ai-misinfo"));
  expect(t).not.toContain("Valuing Water Finance Initiative");
});

test("value chain: line width follows dollars a year on one scale, and a trace lights stage by stage", async ({
  page,
}) => {
  await page.goto("/index.html#value-chain");
  await page.waitForLoadState("networkidle");
  // The key stays on screen beside the chart (design review, 2026-12-16); phones fold it above the chart.
  if (page.viewportSize().width <= 700) await page.locator("#vc-keyfold > summary").click();
  await expect(page.locator("#vc-key")).toBeVisible();
  await expect(page.locator("#vc-key .vc-krow").first()).toContainText("Line pattern: type of tie");
  await expect(page.locator("#vc-key .vc-krow").nth(1)).toContainText("sells to it");
  await expect(page.locator("#vc-key .vc-krow").nth(2)).toContainText("Line width: dollars a year");
  const widths = await page.evaluate(() =>
    [...document.querySelectorAll("#vc-flow path.vc-tie")].map((p) => +p.getAttribute("stroke-width")),
  );
  expect(new Set(widths.map((w) => w.toFixed(1))).size).toBeGreaterThan(8);
  await page.locator("#vc-flow").scrollIntoViewIfNeeded();
  await page.waitForTimeout(4500);
  await page.locator('#vc-flow g[role=button][aria-label^="Microsoft:"]').click();
  const lit = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll("#vc-flow path.vc-tie")].filter((p) =>
          /232, 89, 12|e8590c/i.test(p.getAttribute("stroke")),
        ).length,
    );
  await page.waitForTimeout(150);
  const early = await lit();
  await page.waitForTimeout(3000);
  expect(await lit()).toBeGreaterThan(early);
});

// Owner, 2026-12-10: "clearly see where power flows": who sells, who buys, and who each company relies on.
test("value chain: picking a company marks its sellers and buyers, and the table shows who it answers to", async ({
  page,
}) => {
  await page.goto("/index.html#value-chain");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#vc-flow .vc-ring").first()).toBeAttached();
  await page.locator('#vc-flow g[role=button][aria-label^="Microsoft:"]').focus();
  await page.keyboard.press("Enter");
  const tag = (n) => page.locator(`#vc-flow g[role=button][aria-label^="${n}:"] .vc-tag`);
  await expect(tag("Nvidia")).toContainText("seller");
  await expect(tag("OpenAI")).toContainText("buyer");
  await expect(page.locator("#vc-panel")).toContainText("Who Microsoft answers to");
  const first = page.locator("#vc-power-t tbody tr").first();
  await expect(first).toContainText("Broadcom");
  await expect(first).toContainText("50%");
  await page.locator('[data-psort="holders"]').click();
  await expect(first).toContainText("No one controls the vote");
  await page.locator("#vc-power-all").click();
  await expect(page.locator("#vc-power-t")).toContainText("held by Anthropic's seven co-founders");
  await expect(page.locator("#vc-power-t")).not.toContainText("insiders");
  expect(await page.locator("#vc-power-t tbody tr").count()).toBeGreaterThan(25);
});

test("header: dragging a mesh point reshapes the mountains; a double-click puts it back", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("phone"), "drag checked on desktop");
  await page.goto("/index.html#about");
  await page.waitForLoadState("networkidle");
  const pt = page.locator('.hdr-art .ha-mesh circle[cx="1250"][cy="88.8"]');
  const before = await page.locator(".hdr-art path.ha-peak").getAttribute("d");
  const box = await pt.boundingBox();
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 20, cy + 30, { steps: 5 });
  await page.mouse.up();
  const after = await page.locator(".hdr-art path.ha-peak").getAttribute("d");
  expect(after).not.toBe(before);
  // A minimal header (owner, 2026-12-14): the main mountain's nine points, plus a light scatter of twelve on the back
  // hills ("you can have some nodes, just not as many as last time").
  expect(await page.locator(".hdr-art .ha-mesh circle.ha-drag").count()).toBe(21);
});
