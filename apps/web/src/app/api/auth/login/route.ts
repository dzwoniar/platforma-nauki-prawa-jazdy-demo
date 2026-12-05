import { NextResponse } from "next/server";
import { appUrl, authConfigOrNull, jsonError } from "@/lib/auth-server";
import { authorizationUrl, createLoginState, discover, LOGIN_COOKIE, LOGIN_TTL_SECONDS, secureCookies } from "@/lib/oidc";
import { seal } from "@/lib/session-seal";

export async function GET() {
  const config = authConfigOrNull();
  if (!config) return jsonError("login_unavailable", 503);
  const discovery = await discover(config);
  if (!discovery) return NextResponse.redirect(appUrl(config, "/?konto=blad"), 303);

  const login = createLoginState();
  const response = NextResponse.redirect(authorizationUrl(discovery.authorization_endpoint, config, login), 303);
  response.cookies.set(LOGIN_COOKIE, seal(login, config.sessionSecret), {
    httpOnly: true, sameSite: "lax", secure: secureCookies(config), path: "/api/auth", maxAge: LOGIN_TTL_SECONDS,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
