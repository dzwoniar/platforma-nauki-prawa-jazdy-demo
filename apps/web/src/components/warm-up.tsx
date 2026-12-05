"use client";

import { useEffect } from "react";
import { STATIC_DEMO } from "@/lib/static-demo";

/** Asks the server to wake sleeping backend services as soon as the page is open. */
export function WarmUp() {
  useEffect(() => {
    if (STATIC_DEMO) return;
    void fetch("/api/warmup", { method: "POST", cache: "no-store", keepalive: true }).catch(() => undefined);
  }, []);
  return null;
}
