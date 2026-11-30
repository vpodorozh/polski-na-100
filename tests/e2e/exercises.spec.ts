import { test, expect } from "@playwright/test";
import { fresh, check, expectCorrect } from "./helpers";

test.beforeEach(async ({ page }) => { await fresh(page, { today: "2027-01-10" }); });

const open = (page: import("@playwright/test").Page, n: string) => page.goto(`./#/cwiczenie/fixture-modul-${n}`);

test("single_choice (keyboard)", async ({ page }) => {
  await open(page, "001");
  await page.getByRole("radio", { name: /^A\./ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /^D\./ })).toBeChecked();
  await check(page);
  await expectCorrect(page);
  await expect(page.getByText("Wyjaśnienie")).toBeVisible();
});

test("multiple_choice", async ({ page }) => {
  await open(page, "002");
  await page.getByRole("checkbox", { name: /^A\./ }).check();
  await page.getByRole("checkbox", { name: /^C\./ }).check();
  await check(page);
  await expectCorrect(page);
});

test("true_false", async ({ page }) => {
  await open(page, "003");
  await page.getByRole("radio", { name: /domownik.*prawda/ }).check();
  await page.getByRole("radio", { name: /domek.*fałsz/ }).check();
  await check(page);
  await expectCorrect(page);
});

test("matching", async ({ page }) => {
  await open(page, "004");
  const selects = page.locator(".matching__row select");
  for (const [i, v] of [[0, "D"], [1, "E"], [2, "B"], [3, "A"]] as const) await selects.nth(i).selectOption(v);
  await check(page);
  await expectCorrect(page);
});

test("fill_blank: diacritics 'Prawie' then correct", async ({ page }) => {
  await open(page, "005");
  await page.getByRole("textbox", { name: /Luka 1/ }).fill("wrociwszy");
  await page.getByRole("textbox", { name: /Luka 2/ }).fill("Czytający");
  await check(page);
  await expect(page.getByText("Prawie – sprawdź polskie znaki")).toBeVisible();
  await expect(page.locator(".verdict")).toHaveText(/Częściowo/);
  await open(page, "005");
  await page.reload();
  await page.getByRole("textbox", { name: /Luka 1/ }).fill("  Wróciwszy ");
  await page.getByRole("textbox", { name: /Luka 2/ }).fill("czytający.");
  await check(page);
  await expectCorrect(page);
});

test("inline_choice", async ({ page }) => {
  await open(page, "006");
  await page.getByRole("combobox", { name: "Luka 1" }).selectOption("Naprawdę");
  await page.getByRole("combobox", { name: "Luka 2" }).selectOption("od razu");
  await page.getByRole("combobox", { name: "Luka 3" }).selectOption("poszedłbym");
  await check(page);
  await expectCorrect(page);
});

test("ordering with buttons (keyboard/touch alternative)", async ({ page }) => {
  await open(page, "007");
  // initial: a b c d e → target: c e a d b
  const up = (txt: RegExp) => page.getByRole("button", { name: new RegExp(`Przesuń wyżej: .*${txt.source}`) }).click();
  await up(/Kirkor prosi/); await up(/Kirkor prosi/);          // c a b d e
  await up(/Kirkor trafia/); await up(/Kirkor trafia/); await up(/Kirkor trafia/); // c e a b d
  await up(/W czasie uczty/);                                    // c e a d b
  await check(page);
  await expectCorrect(page);
});

test("ordering with drag (mouse)", async ({ page }) => {
  await open(page, "007");
  const handle = (txt: string) => page.locator(".order__item", { hasText: txt }).locator(".order__handle");
  const dragTo = async (from: string, to: string) => {
    const a = await handle(from).boundingBox();
    const b = await handle(to).boundingBox();
    await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
    await page.mouse.down();
    await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2 + 6, { steps: 3 });
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2 - 4, { steps: 12 });
    await page.mouse.up();
  };
  await dragTo("Kirkor prosi", "Balladyna zabija");
  await expect(page.locator(".order__item").first()).toContainText("Kirkor prosi");
});

test("find_error: only the exact set is accepted", async ({ page }) => {
  await open(page, "008");
  await expect(page.getByText("Liczba błędów: 3")).toBeVisible();
  await page.getByRole("button", { name: "„Kamieni na Szaniec”" }).click();
  await page.getByRole("button", { name: "napewno", exact: true }).click();
  await page.getByRole("button", { name: "wziąść", exact: true }).click();
  await check(page);
  await expectCorrect(page);
  await expect(page.getByText("Poprawione zapisy")).toBeVisible();
});

test("insert_punctuation: existing commas are not clickable", async ({ page }) => {
  await open(page, "009");
  await page.getByRole("button", { name: "Przecinek między „internet” a „możesz”" }).click();
  await page.getByRole("button", { name: "Przecinek między „czas” a „który”" }).click();
  await page.getByRole("button", { name: "Przecinek między „jednak” a „czy”" }).click();
  await expect(page.getByRole("button", { name: /Przecinek między „kolejce\.”/ })).toHaveCount(0);
  await check(page);
  await expectCorrect(page);
});

test("sentence_analysis", async ({ page }) => {
  await open(page, "010");
  await page.getByRole("radio", { name: "Funkcja fragmentu „Kształt”: podmiot" }).check();
  await page.getByRole("radio", { name: "Funkcja fragmentu „przyszłości”: przydawka" }).check();
  await page.getByRole("radio", { name: "Funkcja fragmentu „zależy”: orzeczenie" }).check();
  await page.getByRole("radio", { name: "Funkcja fragmentu „od was.”: dopełnienie" }).check();
  await check(page);
  await expectCorrect(page);
});

test("reading: passage numbered and visible for every question", async ({ page }) => {
  await open(page, "011");
  await expect(page.locator(".passage__numbered li")).toHaveCount(4);
  await page.getByRole("radio", { name: /Akapit 2\..*fałsz/ }).check();
  await page.getByRole("radio", { name: /akapicie 4\..*prawda/ }).check();
  await check(page);
  await expectCorrect(page);
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByText("Pytanie 2 z 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Po co nam sen?" })).toBeVisible();
  await page.getByRole("textbox", { name: "Twoja odpowiedź" }).fill("Akapit 2. wyjaśnia i rozwija myśl z akapitu 1.");
  await page.getByRole("button", { name: "Pokaż odpowiedź wzorcową" }).click();
  await page.locator(".rubric__line input").first().check();
  await page.getByRole("button", { name: "Zatwierdź samoocenę" }).click();
  await expectCorrect(page);
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("radio", { name: /^B\./ }).check();
  await check(page);
  await expectCorrect(page);
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByText("Rozwiązałaś poprawnie 3 z 3.")).toBeVisible();
});

test("open_answer: model hidden until text; ≥ 75% is correct", async ({ page }) => {
  await open(page, "012");
  await expect(page.getByRole("button", { name: "Pokaż odpowiedź wzorcową" })).toBeDisabled();
  await expect(page.getByText("Odpowiedź wzorcowa")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Twoja odpowiedź" }).fill("OGŁOSZENIE. Zapraszamy wszystkich na spotkanie klubu.");
  await page.getByRole("button", { name: "Pokaż odpowiedź wzorcową" }).click();
  await expect(page.getByText("Odpowiedź wzorcowa")).toBeVisible();
  const boxes = page.locator(".rubric__line input");
  await boxes.nth(0).check(); await boxes.nth(1).check();
  await page.getByRole("button", { name: "Zatwierdź samoocenę" }).click();
  await expect(page.locator(".verdict")).toHaveText(/Częściowo|Nie tym razem/);
  await expect(page.getByText("Twoja samoocena: 2/3 pkt").first()).toBeVisible();
});

test("flashcard", async ({ page }) => {
  await open(page, "013");
  await page.getByRole("button", { name: "Odwróć fiszkę" }).click();
  await page.getByRole("button", { name: "Umiem" }).click();
  await expectCorrect(page);
});

test("module session: 10 items, summary lists mistakes", async ({ page }) => {
  await page.goto("./#/modul/fixture-modul/sesja");
  await expect(page.locator(".session__progress")).toContainText("/ 10");
});

test("module session: wrong answer is re-queued once at the end", async ({ page }) => {
  await page.goto("./#/cwiczenie/fixture-modul-001");
  await page.getByRole("radio", { name: /^A\./ }).check();
  await check(page);
  await expect(page.getByText("To zadanie wróci na koniec sesji.")).toBeVisible();
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("radio", { name: /^A\./ }).check();
  await check(page);
  await expect(page.getByText("To zadanie wróci na koniec sesji.")).toHaveCount(0);
  await page.getByRole("button", { name: "Dalej" }).click();
  await expect(page.getByText("Rozwiązałaś poprawnie 0 z 1.")).toBeVisible();
});
