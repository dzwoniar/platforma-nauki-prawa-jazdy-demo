// Security headers for every response (NFR-07). The CSP is strict and nonce-based: only scripts
// that Next.js renders with this request's nonce may run, so injected markup cannot execute.

export const staticSecurityHeaders: ReadonlyArray<{ key: string; value: string }> = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

export function contentSecurityPolicy(nonce: string, isDevelopment: boolean): string {
  return [
    "default-src 'self'",
    // 'unsafe-eval' only in development: React uses eval there for debugging, never in production.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * HSTS value from HSTS_MAX_AGE (seconds), or null when unset/invalid. Opt-in per deployment so
 * local HTTP setups are never affected; no includeSubDomains/preload because the host's parent
 * domain is not ours. Read at request time, so it works with prebuilt container images.
 */
export function strictTransportSecurity(env: Record<string, string | undefined>): string | null {
  const raw = env.HSTS_MAX_AGE?.trim();
  if (!raw || !/^\d{1,9}$/.test(raw)) return null;
  const maxAge = Number(raw);
  return maxAge >= 300 ? `max-age=${maxAge}` : null;
}
