// Public statements found for an unsettled proposal show under it, labelled as unreviewed leads (Trillium, 2026-12-09).
import { expect, test } from "@playwright/test";

test("proposals with public statements found show them as unreviewed leads", async ({ page }) => {
  const ev = await (await page.request.get("/data/status_evidence.json")).json();
  const shown = Object.values(ev.proposals).some((p) =>
    p.evidence.some((h) => h.signal !== "mention" || h.kind !== "news or press release" || h.reviewed),
  );
  test.skip(!shown, "no evidence to show this week");
  await page.goto("/index.html#feed");
  const box = page.locator("details.evid").first();
  await expect(box).toBeAttached({ timeout: 15000 });
  await expect(box.locator("summary")).toContainText("not yet reviewed");
});

// Prediction board is off (window.BOARD_ON in app.js); restore test( when it returns.
test.skip("the prediction board carries the compliance note for investment firms", async ({ page }) => {
  await page.goto("/index.html#predict");
  await expect(page.locator(".bd-mnpi")).toContainText("material nonpublic information", { timeout: 15000 });
});
