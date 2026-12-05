import { NextResponse } from "next/server";
import { parseMaterialCatalog } from "@/lib/material-catalog";
import { upstreamTimeoutMs } from "@/lib/upstream";

const categories = new Set(["B", "C", "C+E"]);

export async function GET(request: Request) {
  const requestedCategory = new URL(request.url).searchParams.get("category");
  if (requestedCategory && !categories.has(requestedCategory)) {
    return NextResponse.json({ error: "invalid_category" }, { status: 400 });
  }

  const apiBaseUrl = (process.env.LEARNING_API_BASE_URL ?? "http://127.0.0.1:8081").replace(/\/$/, "");
  try {
    const target = new URL(`${apiBaseUrl}/api/v1/materials`);
    if (requestedCategory) target.searchParams.set("category", requestedCategory);
    const response = await fetch(target, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(upstreamTimeoutMs(3_000)),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "material_catalog_unavailable" }, { status: 503 });
    }

    const catalog = parseMaterialCatalog(await response.json());
    if (!catalog) {
      return NextResponse.json({ error: "material_catalog_invalid" }, { status: 502 });
    }
    return NextResponse.json({ items: catalog }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "material_catalog_unavailable" }, { status: 503 });
  }
}
