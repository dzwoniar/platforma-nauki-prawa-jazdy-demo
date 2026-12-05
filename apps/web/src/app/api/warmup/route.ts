import { NextResponse } from "next/server";
import { shouldWarm, warmupTargets } from "@/lib/warmup";

let lastWarmAt: number | null = null;

// Fire-and-forget: the response does not wait for sleeping services to wake up.
export async function POST() {
  const now = Date.now();
  if (shouldWarm(lastWarmAt, now)) {
    lastWarmAt = now;
    for (const url of warmupTargets(process.env)) {
      void fetch(url, { cache: "no-store", signal: AbortSignal.timeout(90_000) }).catch(() => undefined);
    }
  }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
