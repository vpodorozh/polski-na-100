import { test, expect } from "@playwright/test";
import { fresh, check } from "./helpers";

test("SRS with injected dates: wrong today → due tomorrow → correct moves to box 2", async ({ page }) => {
  await fresh(page, { today: "2027-01-10" });
  await page.goto("./#/cwiczenie/fixture-modul-001");
  await page.getByRole("radio", { name: /^A\./ }).check();
  await check(page);
  await expect(page.locator(".verdict")).toHaveText(/Nie tym razem/);
  await page.goto("./#/powtorki");
  await expect(page.getByText("Zadania do powtórki na dziś: 0")).toBeVisible();
  await expect(page.getByText("pudełko 1")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("polish-exam/today", "2027-01-11"));
  await page.reload();
  await expect(page.getByText("Zadania do powtórki na dziś: 1")).toBeVisible();
  await page.getByRole("link", { name: "Rozpocznij powtórki" }).click();
  await page.getByRole("radio", { name: /^D\./ }).check();
  await check(page);
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByText("Rozwiązałaś poprawnie 1 z 1.")).toBeVisible();
  await page.waitForTimeout(400);
  const item = await page.evaluate(() => JSON.parse(localStorage.getItem("polish-exam/v1")!).items["fixture-modul-001"]);
  expect(item).toMatchObject({ box: 2, due: "2027-01-14" });
  // first-time correct → due in 7 days
  await page.goto("./#/cwiczenie/fixture-modul-013");
  await page.getByRole("button", { name: "Odwróć fiszkę" }).click();
  await page.getByRole("button", { name: "Umiem" }).click();
  await page.waitForTimeout(400);
  const fc = await page.evaluate(() => JSON.parse(localStorage.getItem("polish-exam/v1")!).items["fixture-modul-013"]);
  expect(fc).toMatchObject({ box: 3, due: "2027-01-18" });
});

test("review: wrong answer is re-queued at the end of the session", async ({ page }) => {
  await fresh(page, {
    today: "2027-01-11",
    progress: { version: 1, startedOn: "2026-11-30", settings: { sessionSize: 10, theme: "auto" }, items: { "fixture-modul-001": { box: 2, due: "2027-01-10", attempts: 2, correct: 1, lastAt: "2027-01-07", lastCorrect: true } }, theoryRead: [], studyDays: [], exams: [], essays: [], planTicks: [] },
  });
  await page.goto("./#/powtorki/sesja");
  await page.getByRole("radio", { name: /^A\./ }).check();
  await check(page);
  await expect(page.getByText("To zadanie wróci na koniec sesji.")).toBeVisible();
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByRole("radio", { name: /^A\./ })).toBeVisible();
});

test("Moje błędy: 'Ćwicz moje błędy' runs all box 1–2 items (not yet due), wrong answer re-queued", async ({ page }) => {
  await fresh(page, {
    today: "2027-01-11",
    progress: { version: 1, startedOn: "2026-11-30", settings: { sessionSize: 10, theme: "auto" }, items: {
      "fixture-modul-001": { box: 1, due: "2027-01-12", attempts: 1, correct: 0, lastAt: "2027-01-11", lastCorrect: false },
      "fixture-modul-013": { box: 4, due: "2027-01-20", attempts: 3, correct: 3, lastAt: "2027-01-06", lastCorrect: true },
    }, theoryRead: [], studyDays: [], exams: [], essays: [], planTicks: [] },
  });
  await page.goto("./#/powtorki");
  await expect(page.getByText("Zadania do powtórki na dziś: 0")).toBeVisible();
  await page.getByRole("link", { name: "Ćwicz moje błędy" }).click();
  await expect(page.locator(".session__progress")).toContainText("/ 1");
  await page.getByRole("radio", { name: /^A\./ }).check();
  await check(page);
  await expect(page.getByText("To zadanie wróci na koniec sesji.")).toBeVisible();
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("radio", { name: /^D\./ }).check();
  await check(page);
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByText("Rozwiązałaś poprawnie 0 z 1.")).toBeVisible();
});

test("settings: session length changes module session size", async ({ page }) => {
  await fresh(page, { today: "2027-01-11" });
  await page.goto("./#/ustawienia");
  await page.getByLabel("Długość sesji (liczba zadań)").selectOption("5");
  await page.goto("./#/modul/fixture-modul/sesja");
  await expect(page.locator(".session__progress")).toContainText("/ 5");
});

test("essay flow: topic → plan → write → self-assess → saved draft", async ({ page }) => {
  await fresh(page, { today: "2027-01-10" });
  await page.goto("./#/wypracowanie?tab=tematy");
  await page.getByRole("link", { name: /warto przyznawać się do błędów/ }).click();
  await page.getByRole("button", { name: "Zacznij pracę nad tym tematem" }).click();
  await page.getByRole("textbox", { name: "Stanowisko / teza" }).fill("Warto przyznawać się do błędów.");
  await expect(page.getByText("Zaplanuj co najmniej dwa argumenty.")).toBeVisible();
  await page.getByRole("button", { name: "Użyj" }).first().click();
  await page.getByRole("tab", { name: "2. Pisanie" }).click();
  const text = Array.from({ length: 210 }, (_, i) => (i % 12 === 11 ? "słowo.\n\nNowy" : "słowo")).join(" ");
  await page.getByRole("textbox", { name: "Twoje wypracowanie" }).fill(text);
  await expect(page.locator(".wc")).toContainText("wyrazów");
  await expect(page.locator(".wc")).toHaveClass(/wc--ok/);
  await page.waitForTimeout(600);
  await page.getByRole("tab", { name: "3. Samoocena" }).click();
  for (const box of await page.locator(".criterion").first().getByRole("checkbox").all()) await box.check();
  await page.getByRole("radio", { name: /^5 –/ }).check();
  await expect(page.locator(".total")).toContainText("Razem:");
  await page.goto("./#/wypracowanie?tab=prace");
  await expect(page.locator(".topic-list li")).toHaveCount(1);
  await expect(page.locator(".topic-list li")).toContainText("przemówienie");
  await page.goto("./#/wypracowanie/wzor/wzor-03");
  await expect(page.getByText("zwrot do adresatów").first()).toBeVisible();
});

test("mock exam: answers autosave, resume after reload, submit and result", async ({ page }) => {
  await fresh(page, { today: "2027-01-10" });
  await page.goto("./#/egzamin/egzamin-testowy");
  await page.getByRole("button", { name: "Rozpocznij egzamin" }).click();
  await expect(page.getByRole("timer")).toHaveText(/2:(30|29):\d\d/);
  await page.getByRole("radio", { name: /schody.*prawda/ }).check();
  await page.getByRole("radio", { name: /odłożył.*fałsz/ }).check();
  await page.getByRole("button", { name: "Następne" }).click();
  await page.getByRole("radio", { name: /^B\./ }).check();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByRole("radio", { name: /^B\./ })).toBeChecked();
  await page.getByRole("button", { name: "Zadanie 1, z odpowiedzią" }).click();
  await expect(page.getByRole("radio", { name: /schody.*prawda/ })).toBeChecked();
  await page.getByRole("button", { name: "II" }).click();
  await page.getByRole("radio", { name: /rozprawka/ }).check();
  await page.getByRole("textbox", { name: "Twoje wypracowanie" }).fill("Za krótka praca.");
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Zakończ i oceń" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("oceń zadania otwarte");
  await page.getByRole("button", { name: "Pokaż wynik" }).click();
  await expect(page.locator(".result__big")).toContainText("2 / 32 pkt");
  await page.getByRole("button", { name: "Dodaj błędne zadania do powtórek" }).click();
  await expect(page.getByText("Dodano do powtórek.")).toBeVisible();
  await page.goto("./#/egzamin");
  await expect(page.locator(".history li")).toHaveCount(1);
});
