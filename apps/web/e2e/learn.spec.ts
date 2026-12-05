import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

// Automated WCAG 2.x A/AA rules. axe catches a subset of issues; it does not replace a manual audit.
async function expectNoAxeViolations(page: Page, step: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const summary = results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} (${node.any[0]?.message ?? node.failureSummary ?? ""})`).join("; ")}`);
  expect(summary, `axe violations on step "${step}"`).toEqual([]);
}

// Proves a control is reachable with Tab alone, in document order, without a mouse.
async function tabTo(page: Page, target: Locator, maxPresses = 40) {
  for (let press = 0; press < maxPresses; press += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Control not reachable by keyboard within ${maxPresses} Tab presses`);
}

async function pressOn(page: Page, target: Locator, maxPresses = 40) {
  await tabTo(page, target, maxPresses);
  await page.keyboard.press("Enter");
}

// SYNTHETIC TEST FIXTURES: placeholder text only, intercepted in the browser for these tests.
// They are not learning content, are never served by the application and assert no traffic rule.
const synthetic = {
  id: "e2e-synthetic-material",
  category: "B",
  learningMode: "theory",
  topicId: "e2e-synthetic-topic",
  title: "Syntetyczna lekcja testowa",
  source: { label: "Syntetyczne źródło testowe", version: "e2e", url: "https://example.org/e2e", checkedAt: "2026-01-01" },
  officialContent: "Syntetyczna treść testowa E2E (nie jest pytaniem egzaminacyjnym).",
  officialAnswer: "Syntetyczna zasada testowa.",
  explanation: "Syntetyczne wyjaśnienie testowe.\n\nKroki:\n1. Syntetyczny krok pierwszy.\n2. Syntetyczny krok drugi.\n\nUwaga: Syntetyczna uwaga testowa.",
  transferCheck: {
    scenario: "Syntetyczna nowa sytuacja testowa E2E.",
    question: "Syntetyczne pytanie sprawdzające?",
    options: [
      { id: "a", text: "Syntetyczna opcja poprawna", correct: true, feedback: "Syntetyczne uzasadnienie poprawnej opcji." },
      { id: "b", text: "Syntetyczna opcja błędna", correct: false, feedback: "Syntetyczne uzasadnienie błędnej opcji." },
    ],
  },
};
const second = { ...synthetic, id: "e2e-synthetic-material-2", title: "Druga syntetyczna lekcja", transferCheck: undefined };

async function serveCatalogue(page: Page, items: unknown[]) {
  await page.route("**/api/materials?*", (route) => route.fulfill({ json: { items } }));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
});

test("landing page leads to a category dashboard with an honest empty state", async ({ page }) => {
  await serveCatalogue(page, []);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Prawo jazdy.");
  await expectNoAxeViolations(page, "landing");

  await pressOn(page, page.getByRole("link", { name: /Kategoria C\+E/ }));
  await expect(page).toHaveURL(/\/nauka\/ce$/);
  await expect(page.getByRole("heading", { name: "Lekcje w drodze" })).toBeVisible();
  await expectNoAxeViolations(page, "dashboard (empty)");

  await page.getByRole("link", { name: "Zobacz lekcje kategorii B" }).click();
  await expect(page).toHaveURL(/\/nauka\/b$/);
  await expect(page.getByRole("heading", { level: 1, name: "Kategoria B" })).toBeVisible();
});

test("keyboard-only lesson: situation, explanation, check with retry, finish and progress on the dashboard", async ({ page }) => {
  await serveCatalogue(page, [synthetic, second]);
  await page.goto("/nauka/b");
  await expect(page.getByRole("heading", { name: synthetic.title }).first()).toBeVisible();
  await expect(page.getByText("Punkty: 0")).toBeVisible();
  await expectNoAxeViolations(page, "dashboard (lessons)");

  await pressOn(page, page.getByRole("link", { name: /Zaczynamy/ }));
  await expect(page).toHaveURL(new RegExp(`/nauka/b/${synthetic.id}$`));
  await expect(page.getByText(synthetic.officialAnswer)).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  await expectNoAxeViolations(page, "lesson: situation");

  await pressOn(page, page.getByRole("button", { name: "Dalej" }));
  await expect(page.getByRole("heading", { level: 1, name: "Jak to zrobić" })).toBeFocused();
  await expect(page.getByText("Syntetyczny krok drugi.")).toBeVisible();
  await expect(page.getByText("Syntetyczna uwaga testowa.")).toBeVisible();
  await expectNoAxeViolations(page, "lesson: explanation");

  await pressOn(page, page.getByRole("button", { name: "Rozumiem", exact: true }));
  await expect(page.getByRole("heading", { level: 1, name: "Sprawdź się" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Sprawdź", exact: true })).toBeDisabled();
  await pressOn(page, page.getByRole("button", { name: /Syntetyczna opcja błędna/ }), 6);
  await expect(page.getByRole("button", { name: /Syntetyczna opcja błędna/ })).toHaveAttribute("aria-pressed", "true");
  await pressOn(page, page.getByRole("button", { name: "Sprawdź", exact: true }), 6);
  await expect(page.getByText("Syntetyczne uzasadnienie błędnej opcji.")).toBeVisible();
  await expectNoAxeViolations(page, "lesson: wrong answer");

  await page.getByRole("button", { name: "Spróbuj jeszcze raz" }).click();
  await page.getByRole("button", { name: /Syntetyczna opcja poprawna/ }).click();
  await page.getByRole("button", { name: "Sprawdź", exact: true }).click();
  await expect(page.getByText("Syntetyczne uzasadnienie poprawnej opcji.")).toBeVisible();
  await page.getByRole("button", { name: "Dalej" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Lekcja zrobiona!" })).toBeFocused();
  await expect(page.getByText("+15 pkt")).toBeVisible();
  await expectNoAxeViolations(page, "lesson: done");

  // Feedback API is deliberately unreachable in this run, so the report must wait locally.
  await page.getByRole("button", { name: /Niejasne/ }).click();
  await page.getByRole("button", { name: "Wyślij" }).click();
  await expect(page.getByText(/wyślemy zgłoszenie automatycznie/)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem("platforma.demo.feedback-outbox.v1") ?? "{}").entries?.length)).toBe(1);

  await expect(page.getByRole("link", { name: /Następna lekcja/ })).toHaveAttribute("href", `/nauka/b/${second.id}`);
  await page.getByRole("link", { name: "Wróć do lekcji" }).click();
  await expect(page.getByText("Punkty: 15")).toBeVisible();
  await expect(page.getByText("Umiesz: 1/2")).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`${synthetic.title}.*Umiesz`) })).toBeVisible();
  await expect(page.getByRole("heading", { name: second.title }).first()).toBeVisible();
});

test("a missed check puts the lesson first in review; local data can be exported and deleted", async ({ page }) => {
  await serveCatalogue(page, [second, synthetic]);
  await page.goto(`/nauka/b/${synthetic.id}`);
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("button", { name: "Nadal nie rozumiem" }).click();
  await expect(page.getByText("Nic nie szkodzi!")).toBeVisible();
  await page.getByRole("button", { name: "Rozumiem", exact: true }).click();
  await page.getByRole("button", { name: /Syntetyczna opcja błędna/ }).click();
  await page.getByRole("button", { name: "Sprawdź", exact: true }).click();
  await page.getByRole("button", { name: "Pomiń" }).click();
  await page.getByRole("link", { name: "Wróć do lekcji" }).click();

  await expect(page.getByText("Do powtórki: 1 lekcja", { exact: false })).toBeVisible();
  await expect(page.locator("#next-title")).toHaveText(synthetic.title);
  await expect(page.getByRole("link", { name: new RegExp(`${synthetic.title}.*Do powtórki`) })).toBeVisible();

  // No transfer check: the lesson falls back to a self-check.
  await page.goto(`/nauka/b/${second.id}`);
  await page.getByRole("button", { name: "Dalej" }).click();
  await page.getByRole("button", { name: "Rozumiem", exact: true }).click();
  await page.getByRole("button", { name: "Tak, umiem" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lekcja zrobiona!" })).toBeVisible();
  await page.getByRole("link", { name: "Wróć do lekcji" }).click();

  await page.getByText("Twoje konto i dane").click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz moje dane (JSON)" }).click();
  const exported = JSON.parse(await (await (await download).createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString("utf8")));
  expect(JSON.stringify(exported)).toContain(synthetic.id);
  await expectNoAxeViolations(page, "dashboard (data section open)");

  await page.getByRole("button", { name: "Usuń historię nauki" }).click();
  await expect(page.getByText("Historia nauki usunięta", { exact: false })).toBeVisible();
  await expect(page.getByText("Punkty: 0")).toBeVisible();
  await expect(page.getByText("Do powtórki:", { exact: false })).toHaveCount(0);
});

test("unknown lesson and unknown category have a way back", async ({ page }) => {
  await serveCatalogue(page, [synthetic]);
  await page.goto("/nauka/b/nie-ma-takiej-lekcji");
  await expect(page.getByRole("heading", { name: "Nie ma takiej lekcji." })).toBeVisible();
  await page.getByRole("link", { name: "Wróć do lekcji" }).click();
  await expect(page).toHaveURL(/\/nauka\/b$/);

  const response = await page.goto("/nauka/x");
  expect(response?.status()).toBe(404);
});
