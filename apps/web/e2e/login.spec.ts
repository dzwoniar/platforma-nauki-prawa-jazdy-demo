import { expect, test } from "@playwright/test";

// Full sign-in round trip against the test-only identity provider (e2e/mock-oidc.mjs): the
// header entry point, PKCE code exchange, sealed session cookie, signed-in state and sign-out.
test("sign in from the header, stay signed in after reload, then sign out", async ({ page, context }) => {
  await page.goto("/");
  const header = page.locator("header").first();
  await header.getByRole("link", { name: "Zaloguj się" }).click();

  await expect(page).toHaveURL(/\/\?konto=zalogowano$/);
  await expect(header.getByRole("button", { name: "Wyloguj" })).toBeVisible();
  const session = (await context.cookies()).find((cookie) => cookie.name === "pnpj_session");
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  expect(session?.value).not.toContain("e2e-user");

  await page.reload();
  await expect(header.getByRole("button", { name: "Wyloguj" })).toBeVisible();

  await header.getByRole("button", { name: "Wyloguj" }).click();
  await expect(header.getByRole("link", { name: "Zaloguj się" })).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === "pnpj_session")).toBe(false);
});

test("a callback without the matching login state does not sign anyone in", async ({ page }) => {
  await page.goto("/api/auth/callback/zitadel?code=forged&state=forged");
  await expect(page).toHaveURL(/\/\?konto=blad$/);
  await expect(page.locator("header").first().getByRole("link", { name: "Zaloguj się" })).toBeVisible();
});
