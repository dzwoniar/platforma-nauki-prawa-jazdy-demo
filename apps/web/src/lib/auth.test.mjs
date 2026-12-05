import assert from "node:assert/strict";
import test from "node:test";
import { seal, unseal } from "./session-seal.ts";
import {
  authorizationUrl, codeChallenge, createLoginState, parseDiscovery, parseLoginState, parseSession,
  readAuthConfig, sessionFromTokenResponse,
} from "./oidc.ts";

const secret = "s".repeat(40);
const env = { OIDC_ISSUER: "https://example.zitadel.cloud/", OIDC_CLIENT_ID: "client-1", OIDC_REDIRECT_URI: "http://localhost:3000/api/auth/callback/zitadel", SESSION_SECRET: secret };

test("sealed cookies round-trip and reject tampering or another secret", () => {
  const sealed = seal({ accessToken: "abc", expiresAt: 1 }, secret);
  assert.deepEqual(unseal(sealed, secret), { accessToken: "abc", expiresAt: 1 });
  assert.equal(unseal(sealed, "x".repeat(40)), null);
  const parts = sealed.split(".");
  parts[2] = Buffer.from("forged").toString("base64url");
  assert.equal(unseal(parts.join("."), secret), null);
  assert.equal(unseal("garbage", secret), null);
  assert.equal(unseal(undefined, secret), null);
  assert.throws(() => seal({}, "short"));
});

test("login stays disabled unless the whole configuration is present", () => {
  assert.equal(readAuthConfig({}), null);
  assert.equal(readAuthConfig({ ...env, SESSION_SECRET: "short" }), null);
  assert.equal(readAuthConfig({ ...env, OIDC_ISSUER: "not a url" }), null);
  const config = readAuthConfig(env);
  assert.equal(config.issuer, "https://example.zitadel.cloud");
  assert.equal(config.scope, "openid");
});

test("authorization URL carries an S256 PKCE challenge, never the verifier", () => {
  const config = readAuthConfig(env);
  const login = createLoginState(0);
  const url = new URL(authorizationUrl("https://example.zitadel.cloud/oauth/v2/authorize", config, login));
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("code_challenge"), codeChallenge(login.verifier));
  assert.equal(url.searchParams.get("state"), login.state);
  assert.ok(!url.toString().includes(login.verifier));
  // RFC 7636 appendix B test vector.
  assert.equal(codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("login state expires and sessions honour token lifetime", () => {
  const login = createLoginState(1_000);
  assert.deepEqual(parseLoginState(login, 2_000), login);
  assert.equal(parseLoginState(login, 1_000 + 601_000), null);
  assert.equal(parseLoginState({ state: "x" }, 2_000), null);

  const session = sessionFromTokenResponse({ access_token: "t", token_type: "Bearer", expires_in: 60 }, 0);
  assert.deepEqual(session, { accessToken: "t", expiresAt: 60_000 });
  assert.equal(parseSession(session, 59_999)?.accessToken, "t");
  assert.equal(parseSession(session, 60_000), null);
  assert.equal(sessionFromTokenResponse({ access_token: "t", token_type: "mac" }, 0), null);
  assert.equal(sessionFromTokenResponse({ error: "invalid_grant" }, 0), null);
});

test("discovery must belong to the configured issuer", () => {
  const good = { issuer: "https://example.zitadel.cloud", authorization_endpoint: "https://example.zitadel.cloud/oauth/v2/authorize", token_endpoint: "https://example.zitadel.cloud/oauth/v2/token" };
  assert.ok(parseDiscovery(good, "https://example.zitadel.cloud"));
  assert.equal(parseDiscovery({ ...good, issuer: "https://evil.example" }, "https://example.zitadel.cloud"), null);
  assert.equal(parseDiscovery({ ...good, token_endpoint: "javascript:alert(1)" }, "https://example.zitadel.cloud"), null);
});

test("reviewer gating reads sub from a JWT and an allowlist", async () => {
  const { subjectFromAccessToken, readReviewerSubjects } = await import("./oidc.ts");
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  assert.equal(subjectFromAccessToken(`${encode({ alg: "RS256" })}.${encode({ sub: "user-1" })}.sig`), "user-1");
  assert.equal(subjectFromAccessToken("opaque-token"), null);
  assert.equal(subjectFromAccessToken(`a.${encode({ sub: 5 })}.c`), null);
  assert.deepEqual([...readReviewerSubjects(" a, b ,,")], ["a", "b"]);
  assert.equal(readReviewerSubjects(undefined).size, 0);
});
