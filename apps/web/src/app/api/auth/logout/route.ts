import { NextResponse } from "next/server";
import { isSameOrigin, jsonError } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/oidc";

// Ends the session in this app. The identity provider session is left to ZITADEL's own logout.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  response.cookies.delete({ name: SESSION_COOKIE, path: "/" });
  return response;
}
