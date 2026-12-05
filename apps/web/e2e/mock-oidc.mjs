// Minimal OpenID provider for end-to-end tests only: discovery, an authorize endpoint that signs
// the user in at once, and a token endpoint that enforces PKCE (S256), client id and redirect URI.
// Never use outside tests: it trusts every request and issues unsigned tokens.
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";

const port = Number(process.env.MOCK_OIDC_PORT ?? 18090);
const issuer = `http://127.0.0.1:${port}`;
const pending = new Map();

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};
const b64url = (value) => Buffer.from(value).toString("base64url");

createServer(async (req, res) => {
  const url = new URL(req.url, issuer);
  if (url.pathname === "/.well-known/openid-configuration") {
    return json(res, 200, { issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token` });
  }
  if (url.pathname === "/authorize") {
    const p = url.searchParams;
    if (p.get("response_type") !== "code" || p.get("code_challenge_method") !== "S256" || !p.get("code_challenge") || !p.get("state")) {
      return json(res, 400, { error: "invalid_request" });
    }
    const code = randomBytes(16).toString("hex");
    pending.set(code, { challenge: p.get("code_challenge"), clientId: p.get("client_id"), redirectUri: p.get("redirect_uri") });
    const back = new URL(p.get("redirect_uri"));
    back.searchParams.set("code", code);
    back.searchParams.set("state", p.get("state"));
    res.writeHead(302, { Location: back.toString() });
    return res.end();
  }
  if (url.pathname === "/token" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const form = new URLSearchParams(body);
    const grant = pending.get(form.get("code") ?? "");
    pending.delete(form.get("code") ?? "");
    const verifier = form.get("code_verifier") ?? "";
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    if (form.get("grant_type") !== "authorization_code" || !grant || grant.clientId !== form.get("client_id")
      || grant.redirectUri !== form.get("redirect_uri") || grant.challenge !== challenge) {
      return json(res, 400, { error: "invalid_grant" });
    }
    const token = `${b64url(JSON.stringify({ alg: "none" }))}.${b64url(JSON.stringify({ sub: "e2e-user", iss: issuer }))}.sig`;
    return json(res, 200, { access_token: token, token_type: "Bearer", expires_in: 3600 });
  }
  if (url.pathname === "/healthz") return json(res, 200, { status: "ok" });
  return json(res, 404, { error: "not_found" });
}).listen(port, "127.0.0.1");
