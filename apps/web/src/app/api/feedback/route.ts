import { NextResponse } from "next/server";
import { upstreamTimeoutMs } from "@/lib/upstream";

const signals = new Set(["helpful", "unclear", "incorrect"]);

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_feedback" }, { status: 400 });
  }
  if (!isFeedback(payload)) {
    return NextResponse.json({ error: "invalid_feedback" }, { status: 400 });
  }

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "invalid_idempotency_key" }, { status: 400 });
  }

  const apiBaseUrl = (process.env.FEEDBACK_OPS_API_BASE_URL ?? "http://127.0.0.1:8083").replace(/\/$/, "");
  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/feedback`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(upstreamTimeoutMs(3_000)),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok || !isReceipt(body)) {
      return NextResponse.json({ error: "feedback_unavailable" }, { status: 503 });
    }
    return NextResponse.json(body, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "feedback_unavailable" }, { status: 503 });
  }
}

function isFeedback(value: unknown): value is { materialId: string; signal: string; comment?: string } {
  if (!isRecord(value) || !Object.keys(value).every((key) => key === "materialId" || key === "signal" || key === "comment")) return false;
  return typeof value.materialId === "string" && value.materialId.trim().length > 0
    && typeof value.signal === "string" && signals.has(value.signal)
    && (value.comment === undefined || (typeof value.comment === "string" && [...value.comment].length <= 2000));
}

function isReceipt(value: unknown): value is { feedbackId: string; status: "received" } {
  return isRecord(value) && typeof value.feedbackId === "string" && value.feedbackId.length > 0 && value.status === "received";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
