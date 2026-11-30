import { expect, type Page } from "@playwright/test";

export async function fresh(page: Page, opts: { today?: string; progress?: unknown; raw?: string } = {}) {
  await page.goto("./");
  await page.evaluate(({ today, progress, raw }) => {
    localStorage.clear();
    if (today) localStorage.setItem("polish-exam/today", today);
    if (progress) localStorage.setItem("polish-exam/v1", JSON.stringify(progress));
    if (raw !== undefined) localStorage.setItem("polish-exam/v1", raw);
  }, opts);
  await page.reload();
}

export async function check(page: Page) {
  await page.getByRole("button", { name: "Sprawdź" }).click();
}

export async function expectCorrect(page: Page) {
  await expect(page.locator(".verdict")).toHaveText(/Dobrze!/);
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
  return errors;
}
