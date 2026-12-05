import { createHash, randomBytes } from "node:crypto";
// Must match MIN_SECRET_LENGTH in session-seal.ts (kept import-free so Node tests run without a bundler).
const MIN_SECRET_LENGTH = 32;

// Authorization Code + PKCE for a public client (ZITADEL "PKCE" app): no client secret exists,
// the server-side handlers keep the verifier and the resulting token in sealed httpOnly cookies.

export const LOGIN_COOKIE = "pnpj_login";
export const SESSION_COOKIE = "pnpj_session";
export const LOGIN_TTL_SECONDS = 600;

export type AuthConfig = {
  issuer: string;
  clientId: string;
  redirectUri: string;
  sessionSecret: string;
  scope: string;
};

export type LoginState = { state: string; verifier: string; nonce: string; createdAt: number };
export type Session = { accessToken: string; expiresAt: number };

/** Login is enabled only when every value is present; otherwise the app stays a demo without accounts. */
export function readAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const issuer = env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const clientId = env.OIDC_CLIENT_ID?.trim();
  const redirectUri = env.OIDC_REDIRECT_URI?.trim();
  const sessionSecret = env.SESSION_SECRET ?? "";
  if (!issuer || !clientId || !redirectUri || sessionSecret.length < MIN_SECRET_LENGTH) return null;
  if (!isHttpUrl(issuer) || !isHttpUrl(redirectUri)) return null;
  // ZITADEL puts the project in the access token audience with this reserved scope.
  const scope = env.OIDC_SCOPE?.trim() || "openid";
  return { issuer, clientId, redirectUri, sessionSecret, scope };
}

export function createLoginState(now = Date.now()): LoginState {
  return { state: randomToken(), verifier: randomToken(48), nonce: randomToken(), createdAt: now };
}

export function codeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

export function authorizationUrl(endpoint: string, config: AuthConfig, login: LoginState): string {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: config.scope,
    state: login.state,
    nonce: login.nonce,
    code_challenge: codeChallenge(login.verifier),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

export function parseLoginState(value: unknown, now = Date.now()): LoginState | null {
  if (!isRecord(value)) return null;
  const { state, verifier, nonce, createdAt } = value;
  if (typeof state !== "string" || typeof verifier !== "string" || typeof nonce !== "string" || typeof createdAt !== "number") return null;
  if (now - createdAt > LOGIN_TTL_SECONDS * 1000 || createdAt > now + 60_000) return null;
  return { state, verifier, nonce, createdAt };
}

export function parseSession(value: unknown, now = Date.now()): Session | null {
  if (!isRecord(value)) return null;
  const { accessToken, expiresAt } = value;
  if (typeof accessToken !== "string" || accessToken.length === 0 || typeof expiresAt !== "number") return null;
  return expiresAt > now ? { accessToken, expiresAt } : null;
}

/** Turns a token endpoint response into a session; caps lifetime so a stale token is never kept long. */
export function sessionFromTokenResponse(body: unknown, now = Date.now()): Session | null {
  if (!isRecord(body) || typeof body.access_token !== "string" || body.access_token.length === 0) return null;
  if (typeof body.token_type !== "string" || body.token_type.toLowerCase() !== "bearer") return null;
  const lifetime = typeof body.expires_in === "number" && body.expires_in > 0 ? Math.min(body.expires_in, 12 * 3600) : 3600;
  return { accessToken: body.access_token, expiresAt: now + lifetime * 1000 };
}

export type Discovery = { authorization_endpoint: string; token_endpoint: string; end_session_endpoint?: string };

export function parseDiscovery(body: unknown, issuer: string): Discovery | null {
  if (!isRecord(body) || typeof body.issuer !== "string" || body.issuer.replace(/\/$/, "") !== issuer) return null;
  if (typeof body.authorization_endpoint !== "string" || !isHttpUrl(body.authorization_endpoint)) return null;
  if (typeof body.token_endpoint !== "string" || !isHttpUrl(body.token_endpoint)) return null;
  const endSession = typeof body.end_session_endpoint === "string" && isHttpUrl(body.end_session_endpoint) ? body.end_session_endpoint : undefined;
  return { authorization_endpoint: body.authorization_endpoint, token_endpoint: body.token_endpoint, ...(endSession ? { end_session_endpoint: endSession } : {}) };
}

export async function discover(config: AuthConfig): Promise<Discovery | null> {
  try {
    const response = await fetch(`${config.issuer}/.well-known/openid-configuration`, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
    return response.ok ? parseDiscovery(await response.json(), config.issuer) : null;
  } catch {
    return null;
  }
}

/**
 * Reads `sub` from a JWT access token without verifying it. Only for UI gating of tokens this server
 * obtained itself over TLS and keeps sealed; APIs must still verify every token they receive.
 */
export function subjectFromAccessToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return isRecord(payload) && typeof payload.sub === "string" && payload.sub.length > 0 ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Account ids (ZITADEL user ids) allowed to see unpublished drafts; empty disables the preview. */
export function readReviewerSubjects(raw: string | undefined): Set<string> {
  return new Set((raw ?? "").split(",").map((value) => value.trim()).filter(Boolean));
}

export function secureCookies(config: AuthConfig): boolean {
  return config.redirectUri.startsWith("https://");
}

function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
