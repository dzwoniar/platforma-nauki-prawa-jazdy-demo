import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readAuthConfig, parseSession, SESSION_COOKIE, type AuthConfig, type Session } from "@/lib/oidc";
import { unseal } from "@/lib/session-seal";

export async function currentSession(config: AuthConfig): Promise<Session | null> {
  const jar = await cookies();
  return parseSession(unseal(jar.get(SESSION_COOKIE)?.value, config.sessionSecret));
}

export function authConfigOrNull(): AuthConfig | null {
  return readAuthConfig();
}

/** Blocks cross-site state changes: mutating account requests must come from this origin. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function appUrl(config: AuthConfig, path: string): URL {
  return new URL(path, config.redirectUri);
}
