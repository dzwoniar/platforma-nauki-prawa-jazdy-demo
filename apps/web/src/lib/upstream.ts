/**
 * Timeout for calls from the web server to the backend APIs. Free hosting puts idle services to
 * sleep and the first request can take up to a minute, so deployments may raise it with
 * UPSTREAM_TIMEOUT_MS (1 s – 90 s); locally the short default keeps failures fast.
 */
export function upstreamTimeoutMs(defaultMs: number, env: Record<string, string | undefined> = process.env): number {
  const configured = Number(env.UPSTREAM_TIMEOUT_MS);
  if (!Number.isFinite(configured) || configured < 1_000) return defaultMs;
  return Math.min(Math.max(configured, defaultMs), 90_000);
}
