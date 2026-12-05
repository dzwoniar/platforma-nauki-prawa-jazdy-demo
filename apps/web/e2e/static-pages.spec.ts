import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function expectNoAxeViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}

test("data handling page is linked from the footer and accessible", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Jak przechowujemy dane" }).click();
  await expect(page).toHaveURL(/\/dane$/);
  await expect(page.getByRole("heading", { level: 1, name: "Jak przechowujemy dane" })).toBeVisible();
  await expect(page.getByText("To nie jest jeszcze polityka prywatności", { exact: false })).toBeVisible();
  await expectNoAxeViolations(page);
});

test("unknown address shows a Polish 404 page with a way back", async ({ page }) => {
  const response = await page.goto("/nie-ma-takiej-strony");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Nie ma takiej strony." })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("link", { name: /Wróć na stronę główną/ }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("reviewer draft preview does not exist without reviewer configuration", async ({ page }) => {
  const response = await page.goto("/podglad");
  expect(response?.status()).toBe(404);
});

test("header stays visible while scrolling and the page asks to wake backend services", async ({ page }) => {
  const warmup = page.waitForRequest((request) => request.url().endsWith("/api/warmup") && request.method() === "POST");
  await page.goto("/");
  await warmup;
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  const header = page.locator("header").first();
  await expect(header).toBeInViewport();
  expect(await header.evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
});
