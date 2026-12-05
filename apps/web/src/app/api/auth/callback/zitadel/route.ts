import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appUrl, authConfigOrNull, jsonError } from "@/lib/auth-server";
import { discover, LOGIN_COOKIE, parseLoginState, SESSION_COOKIE, secureCookies, sessionFromTokenResponse } from "@/lib/oidc";
import { seal, unseal } from "@/lib/session-seal";
import { timingSafeEqual } from "node:crypto";

// Redirect URI registered in ZITADEL. Exchanges the code with the PKCE verifier (no client secret).
export async function GET(request: Request) {
  const config = authConfigOrNull();
  if (!config) return jsonError("login_unavailable", 503);
  const jar = await cookies();
  const login = parseLoginState(unseal(jar.get(LOGIN_COOKIE)?.value, config.sessionSecret));
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const state = params.get("state") ?? "";

  const fail = () => {
    const response = NextResponse.redirect(appUrl(config, "/?konto=blad"), 303);
    response.cookies.delete({ name: LOGIN_COOKIE, path: "/api/auth" });
    return response;
  };
  if (!login || !code || !sameToken(state, login.state)) return fail();

  const discovery = await discover(config);
  if (!discovery) return fail();
  let session = null;
  try {
    const tokenResponse = await fetch(discovery.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.redirectUri, client_id: config.clientId, code_verifier: login.verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (tokenResponse.ok) session = sessionFromTokenResponse(await tokenResponse.json());
  } catch {
    session = null;
  }
  if (!session) return fail();

  const response = NextResponse.redirect(appUrl(config, "/?konto=zalogowano"), 303);
  response.cookies.delete({ name: LOGIN_COOKIE, path: "/api/auth" });
  response.cookies.set(SESSION_COOKIE, seal(session, config.sessionSecret), {
    httpOnly: true, sameSite: "lax", secure: secureCookies(config), path: "/",
    maxAge: Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000)),
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function sameToken(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
