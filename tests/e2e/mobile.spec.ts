import { test, expect } from "@playwright/test";
import { fresh } from "./helpers";

for (const path of ["./#/", "./#/cwiczenie/fixture-modul-011", "./#/cwiczenie/fixture-modul-009", "./#/wypracowanie", "./#/plan", "./#/egzamin/egzamin-testowy"]) {
  test(`360 px: no horizontal scroll on ${path}`, async ({ page }) => {
    await fresh(page, { today: "2027-01-10" });
    await page.goto(path);
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("360 px: menu button opens navigation", async ({ page }) => {
  await fresh(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("navigation", { name: "Główna nawigacja" }).getByRole("link", { name: "Lektury", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lektury");
});
