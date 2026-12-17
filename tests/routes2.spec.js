// Lab pathways: two-step routes and the investors holding the route companies. Live data.
import { expect, test } from "@playwright/test";

test("Lab pathways: two-step routes and holders of the route companies, each sourced", async ({ page }) => {
  await page.goto("/index.html#pathways");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#pw-routes-h")).toBeHidden(); // opens with no lab chosen
  await page.click('#tab-pathways [data-lab="openai"]');
  const two = page.locator("#pw-twostep tbody tr");
  if (await two.count()) await expect(two.first().locator("a.src").first()).toBeVisible();
  const holders = page.locator("#pw-holders tbody tr");
  if (await holders.count()) {
    await expect(page.locator("#pw-holders")).toContainText("A holding is not a vote or a filing.");
    await expect(holders.first()).toContainText("$");
  }
});

test("Shared owners: each lab owner's share held by the three largest managers, with the chosen lab's owners marked", async ({
  page,
}) => {
  await page.goto("/index.html#pathways");
  await page.click('#tab-pathways [data-lab="openai"]'); // the tab opens with no lab chosen
  const fig = page.locator(".pw-so");
  await expect(fig).toBeVisible();
  await expect(fig.locator(".fig-title")).toHaveText(
    "Share of each lab owner held by BlackRock, Vanguard and State Street",
  );
  await expect(fig.locator(".pw-so-row").first()).toContainText("%");
  await expect(fig.locator(".pw-so-row.mine").first()).toBeVisible();
  await expect(fig.locator("a.src").first()).toBeVisible();
  await expect(fig.locator(".fig-src")).toContainText("SEC Form 13F");
});

// Owner, 2026-12-11: "evenly spread ... so you don't see any white space or gaps like there are now".
test("Routes table: widths follow the content, and a long list opens across the whole table", async ({
  page,
}, info) => {
  test.skip(info.project.name.startsWith("phone"), "on phones each row is a card");
  await page.goto("/index.html#pathways");
  await page.click('#tab-pathways [data-lab="anthropic"]');
  const table = page.locator(".pw-routes-t");
  const tall = () => table.locator("tbody tr").evaluateAll((rs) => Math.max(...rs.map((r) => r.offsetHeight)));
  await expect(table.locator("col")).toHaveCount(6);
  expect(await tall()).toBeLessThan(400);
  const row = table.locator("tbody tr", { hasText: "GOOGL" }).first();
  const more = row.locator("td:nth-child(4) summary");
  await more.click();
  const strip = table.locator("tr.pw-open");
  await expect(strip).toContainText("Trillium Asset Management");
  expect(await tall()).toBeLessThan(400);
  await more.click();
  await expect(strip).toHaveCount(0);
});
