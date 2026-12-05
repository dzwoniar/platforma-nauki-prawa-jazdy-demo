import { NextResponse } from "next/server";
import { authConfigOrNull, currentSession } from "@/lib/auth-server";

export async function GET() {
  const config = authConfigOrNull();
  const signedIn = config ? (await currentSession(config)) !== null : false;
  return NextResponse.json({ enabled: config !== null, signedIn }, { headers: { "Cache-Control": "no-store" } });
}
