import { expect, type Page, test } from "@playwright/test";

// NFR-03 working thresholds from the PRD, measured in the lab against a production build.
// Lab numbers on a CI runner are only a regression guard, not field Core Web Vitals.
const LCP_BUDGET_MS = 2_500;
const CLS_BUDGET = 0.1;
const INTERACTION_BUDGET_MS = 200;

declare global {
  interface Window {
    __vitals: { lcp: number; cls: number; interactions: number[] };
  }
}

async function observeVitals(page: Page) {
  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0, interactions: [] };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) window.__vitals.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    // Event Timing: input delay + processing + next paint, the basis of INP.
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if (entry.interactionId) window.__vitals.interactions.push(entry.duration);
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
}

async function expectNoHorizontalOverflow(page: Page, step: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `horizontal overflow on step "${step}"`).toBeLessThanOrEqual(0);
}

// SYNTHETIC TEST FIXTURE: placeholder text only, with long words to stress the layout.
const layoutMaterial = {
  id: "e2e-layout-material",
  category: "B",
  learningMode: "theory",
  topicId: "e2e-layout-topic",
  title: "Syntetyczna lekcja do sprawdzenia układu strony",
  illustration: "prawa-reka",
  source: { label: "Syntetyczne źródło testowe", version: "e2e", url: "https://example.org/e2e", checkedAt: "2026-01-01" },
  officialContent: "Syntetyczna treść testowa E2E.",
  officialAnswer: "Syntetyczna zasada testowa z dłuższymi słowami: najprawdopodobniej, nieprzewidywalnie.",
  explanation: "Syntetyczne wyjaśnienie.\n\n1. Krok pierwszy.\n2. Krok drugi.",
  transferCheck: {
    scenario: "Syntetyczna sytuacja.",
    question: "Syntetyczne pytanie?",
    options: [
      { id: "a", text: "Opcja A", correct: true, feedback: "Syntetyczne uzasadnienie A." },
      { id: "b", text: "Opcja B", correct: false, feedback: "Syntetyczne uzasadnienie B." },
    ],
  },
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
});

test("layout fits the viewport on every screen", async ({ page }) => {
  await page.route("**/api/materials?*", (route) => route.fulfill({ json: { items: [layoutMaterial] } }));
  await page.reload();
  await expectNoHorizontalOverflow(page, "landing");
  await page.goto("/nauka/b");
  await expect(page.getByRole("link", { name: /Zaczynamy/ })).toBeVisible();
  await expectNoHorizontalOverflow(page, "dashboard");
  await page.getByRole("link", { name: /Zaczynamy/ }).click();
  await expect(page.getByRole("img").first()).toBeVisible();
  await expectNoHorizontalOverflow(page, "lesson: situation");
  await page.getByRole("button", { name: "Dalej" }).click();
  await expectNoHorizontalOverflow(page, "lesson: explanation");
  await page.getByRole("button", { name: "Rozumiem", exact: true }).click();
  await page.getByRole("button", { name: /Opcja A/ }).click();
  await page.getByRole("button", { name: "Sprawdź", exact: true }).click();
  await expectNoHorizontalOverflow(page, "lesson: check");
  await page.getByRole("button", { name: "Dalej" }).click();
  await expectNoHorizontalOverflow(page, "lesson: done");
});

// On the mobile project, approximate a mid-range phone on a slow mobile network (Lighthouse's
// "Slow 4G" profile: 150 ms RTT, ~1.6 Mbps down, ~750 kbps up, 4x CPU slowdown).
async function throttleLikeMidRangePhone(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
}

test("lab performance stays within the NFR-03 working budgets", async ({ page }) => {
  // Budgets are measured on the empty-catalogue path, independent of published content.
  await page.route("**/api/materials?*", (route) => route.fulfill({ json: { items: [] } }));
  await observeVitals(page);
  // Measure a cold load: the beforeEach visit must not serve scripts and styles from cache.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (test.info().project.name === "mobile") await throttleLikeMidRangePhone(page);
  await page.goto("/nauka/b");
  const lessons = page.getByRole("heading", { name: "Lekcje w drodze" });
  await expect(lessons).toBeVisible();

  // Interactions finalize LCP; each one must paint visible feedback quickly.
  const summary = page.getByText("Twoje konto i dane");
  await summary.click();
  await expect(page.getByRole("button", { name: "Pobierz moje dane (JSON)" })).toBeVisible();
  await summary.click();
  await expect(page.getByRole("button", { name: "Pobierz moje dane (JSON)" })).toBeHidden();

  const vitals = await page.evaluate(() => window.__vitals);
  const slowestInteraction = Math.max(0, ...vitals.interactions);
  test.info().annotations.push({
    type: "vitals",
    description: `LCP ${Math.round(vitals.lcp)} ms, CLS ${vitals.cls.toFixed(3)}, slowest interaction ${Math.round(slowestInteraction)} ms`,
  });
  console.log(`[${test.info().project.name}] LCP ${Math.round(vitals.lcp)} ms · CLS ${vitals.cls.toFixed(3)} · slowest interaction ${Math.round(slowestInteraction)} ms`);
  expect(vitals.lcp, "LCP was not recorded").toBeGreaterThan(0);
  expect(vitals.lcp).toBeLessThanOrEqual(LCP_BUDGET_MS);
  expect(vitals.cls).toBeLessThan(CLS_BUDGET);
  expect(slowestInteraction).toBeLessThan(INTERACTION_BUDGET_MS);
});
