import { test, expect } from "@playwright/test";
import { fresh, collectErrors } from "./helpers";

test("dashboard renders countdown and navigation works without console errors", async ({ page }) => {
  const errors = collectErrors(page);
  await fresh(page, { today: "2026-11-29" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Do egzaminu zostało 162 dni");
  await expect(page.getByText("Moduł testowy")).toBeVisible();
  for (const [link, heading] of [
    ["Powtórki", "Powtórki"], ["Lektury", "Lektury"], ["Wypracowanie", "Trener wypracowań"],
    ["Egzamin próbny", "Egzaminy próbne"], ["Plan nauki", "Plan nauki"], ["Ustawienia", "Ustawienia"],
  ]) {
    await page.getByRole("navigation", { name: "Główna nawigacja" }).getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
  await page.goto("./#/lektury/balladyna");
  await expect(page.getByRole("heading", { name: "Bohaterowie" })).toBeVisible();
  await page.goto("./#/modul/fixture-modul");
  await expect(page.getByRole("tab", { name: "Ściąga" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Imiesłowowy równoważnik zdania" }).first()).toBeVisible();
  await page.goto("./#/plan");
  await expect(page.getByText("Tydzień 23")).toBeVisible();
  expect(errors).toEqual([]);
});

test("deep link + reload works from a sub-path (GitHub Pages style)", async ({ page }) => {
  await page.goto("http://localhost:4181/podkatalog/#/lektury");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lektury");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lektury");
  await page.goto("http://localhost:4181/podkatalog/#/wypracowanie/temat/temat-03");
  await expect(page.getByText("warto przyznawać się do błędów").first()).toBeVisible();
});

test("corrupted localStorage falls back to empty state with a notice", async ({ page }) => {
  await fresh(page, { raw: "{to nie jest json" });
  await expect(page.getByRole("alert")).toContainText("uszkodzone");
  await page.getByRole("button", { name: "Rozumiem" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("export → reset → import restores progress", async ({ page }) => {
  await fresh(page, { today: "2027-01-10" });
  await page.goto("./#/cwiczenie/fixture-modul-001");
  await page.getByRole("radio", { name: /^D\./ }).check();
  await page.getByRole("button", { name: "Sprawdź" }).click();
  await page.goto("./#/ustawienia");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Eksportuj/ }).click()]);
  const path = await download.path();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Wyczyść wszystkie postępy" }).click();
  await expect(page.getByText("Postępy zostały usunięte.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("polish-exam/v1")!).items).length)).toBe(0);
  await page.getByTestId("import-file").setInputFiles(path!);
  await expect(page.getByText("Postępy zostały wczytane.")).toBeVisible();
  const items = await page.evaluate(() => JSON.parse(localStorage.getItem("polish-exam/v1")!).items);
  expect(items["fixture-modul-001"].box).toBe(3);
});
