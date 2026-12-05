/**
 * Free hosting puts idle backend services to sleep and the first request can take up to a minute.
 * The page asks the web server to wake them as soon as it loads, so by the time the learner clicks
 * something the APIs are usually awake. Warm-ups are throttled globally, so the endpoint cannot be
 * used to multiply outbound traffic.
 */
export const WARMUP_INTERVAL_MS = 4 * 60 * 1000;

export function shouldWarm(lastWarmAt: number | null, now: number, intervalMs = WARMUP_INTERVAL_MS): boolean {
  return lastWarmAt === null || now - lastWarmAt >= intervalMs || now < lastWarmAt;
}

/** Health URLs of the backend APIs, from the same variables the proxy routes use. */
export function warmupTargets(env: Record<string, string | undefined>): string[] {
  const bases = [
    env.LEARNING_API_BASE_URL ?? "http://127.0.0.1:8081",
    env.PROGRESS_API_BASE_URL ?? "http://127.0.0.1:8082",
    env.FEEDBACK_OPS_API_BASE_URL ?? "http://127.0.0.1:8083",
  ];
  return [...new Set(bases.map((base) => `${base.trim().replace(/\/$/, "")}/healthz`))];
}
