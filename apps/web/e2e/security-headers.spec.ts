import { expect, test } from "@playwright/test";

// NFR-07: strict, nonce-based CSP and baseline security headers, with the app still working.
test("pages send a strict per-request CSP and the app runs without violations", async ({ page, request }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });

  const response = await page.goto("/");
  const headers = response!.headers();
  const policy = headers["content-security-policy"] ?? "";
  expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(policy).not.toContain("unsafe-inline");
  expect(policy).not.toContain("unsafe-eval");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["x-powered-by"]).toBeUndefined();

  // Hydration works under the policy: client-side state changes on click.
  await page.goto("/nauka/b");
  // The lesson list is fetched and rendered on the client, so it only appears after hydration.
  await expect(page.getByRole("link", { name: /Zaczynamy/ })).toBeVisible();
  expect(violations).toEqual([]);

  // A fresh nonce for every request.
  const second = await request.get("/");
  expect(second.headers()["content-security-policy"]).not.toBe(policy);

  // API routes get the baseline headers too.
  const api = await request.get("/api/categories");
  expect(api.headers()["x-content-type-options"]).toBe("nosniff");
});
