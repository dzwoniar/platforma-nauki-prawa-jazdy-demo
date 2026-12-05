import type { NextConfig } from "next";
import { staticSecurityHeaders } from "./src/lib/security-headers";

// Makieta na GitHub Pages: statyczny eksport bez API i bez proxy (scripts/build-static-demo.mjs).
const staticDemo = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";

const nextConfig: NextConfig = staticDemo
  ? {
      output: "export",
      basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
      trailingSlash: true,
      images: { unoptimized: true },
      poweredByHeader: false,
    }
  : {
      poweredByHeader: false,
      // The container build (Dockerfile.web) sets NEXT_OUTPUT=standalone; `next start` keeps the default.
      ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
      async headers() {
        return [{ source: "/:path*", headers: [...staticSecurityHeaders] }];
      },
    };

export default nextConfig;
