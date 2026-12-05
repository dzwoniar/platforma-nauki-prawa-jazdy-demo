import { NextResponse } from "next/server";
import { upstreamTimeoutMs } from "@/lib/upstream";
import { authConfigOrNull, currentSession, isSameOrigin, jsonError } from "@/lib/auth-server";

// Server-side bridge to the Identity & Progress API: the access token never reaches browser JS.
const MAX_BODY_BYTES = 512 * 1024;

async function forward(request: Request, method: "GET" | "POST" | "DELETE", path: string, body?: string) {
  const config = authConfigOrNull();
  if (!config) return jsonError("login_unavailable", 503);
  if (method !== "GET" && !isSameOrigin(request)) return jsonError("forbidden", 403);
  const session = await currentSession(config);
  if (!session) return jsonError("not_signed_in", 401);

  const apiBaseUrl = (process.env.PROGRESS_API_BASE_URL ?? "http://127.0.0.1:8082").replace(/\/$/, "");
  const headers: Record<string, string> = { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    const key = request.headers.get("Idempotency-Key");
    if (key) headers["Idempotency-Key"] = key;
  }
  try {
    const upstream = await fetch(`${apiBaseUrl}${path}`, { method, headers, body, cache: "no-store", signal: AbortSignal.timeout(upstreamTimeoutMs(10_000)) });
    if (upstream.status === 401) return jsonError("not_signed_in", 401);
    const payload: unknown = await upstream.json().catch(() => null);
    if (!upstream.ok || payload === null) return jsonError(upstream.status === 400 ? "invalid_request" : "progress_unavailable", upstream.status === 400 ? 400 : 503);
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("progress_unavailable", 503);
  }
}

export function GET(request: Request) {
  return forward(request, "GET", "/api/v1/progress-events");
}

export function DELETE(request: Request) {
  return forward(request, "DELETE", "/api/v1/progress-events");
}

export async function POST(request: Request) {
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) return jsonError("payload_too_large", 413);
  return forward(request, "POST", "/api/v1/progress-events/import", body);
}
