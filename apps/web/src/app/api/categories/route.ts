import { NextResponse } from "next/server";
import { parseCategoryCatalog } from "@/lib/category-catalog";
import { upstreamTimeoutMs } from "@/lib/upstream";

export async function GET() {
  const apiBaseUrl = (process.env.LEARNING_API_BASE_URL ?? "http://127.0.0.1:8081").replace(/\/$/, "");

  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/categories`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(upstreamTimeoutMs(3_000)),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "category_catalog_unavailable" }, { status: 503 });
    }

    const catalog = parseCategoryCatalog(await response.json());
    if (!catalog) {
      return NextResponse.json({ error: "category_catalog_invalid" }, { status: 502 });
    }
    return NextResponse.json({ items: catalog }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "category_catalog_unavailable" }, { status: 503 });
  }
}
