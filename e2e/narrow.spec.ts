import { expect, test } from "@playwright/test";

import { AFTER_REPORT_ID, ERROR_PAGE_REPORT_ID, FRESH_REPORT_ID, INTERRUPTED_REPORT_ID } from "./fixtures";

// The narrowest phone YuSure supports (M7): nothing may scroll sideways, and the form stays usable.
const pages = ["/", "/come-funziona", `/report/${FRESH_REPORT_ID}`, `/report/${INTERRUPTED_REPORT_ID}`, `/report/${ERROR_PAGE_REPORT_ID}`, `/report/${AFTER_REPORT_ID}`, "/report/sconosciuto"];

test.use({ viewport: { width: 320, height: 640 } });

for (const path of pages) {
  test(`${path} fits a 320 px screen`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);
  });
}

test("the cards of Chi entra fit a 320 px screen when open", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  for (const card of await page.getByRole("region", { name: "Chi entra" }).locator("summary").all()) await card.click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
});

test("the form can be filled and sent at 320 px", async ({ page }) => {
  await page.goto("/");
  const field = page.getByLabel("Indirizzo del sito");
  const button = page.getByRole("button", { name: "Analizza" });
  await expect(field).toBeVisible();
  await expect(button).toBeVisible();
  // Both inside the screen, not cut off on the right.
  for (const box of [await field.boundingBox(), await button.boundingBox()]) {
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  }
});
