import type { Metadata } from "next";
import { connection } from "next/server";
import { STATIC_DEMO } from "@/lib/static-demo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Platforma Nauki Prawa Jazdy — ucz się rozumieć przepisy",
  description: "Przygotowanie do prawa jazdy oparte na rozumieniu i bezpiecznym zastosowaniu reguł.",
};

// Rendered per request so Next.js can attach the CSP nonce from proxy.ts to its scripts.
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!STATIC_DEMO) await connection();
  return (
    <html lang="pl">
      {STATIC_DEMO && (
        <head>
          <meta httpEquiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'" />
        </head>
      )}
      <body>
        {STATIC_DEMO && (
          <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
            Makieta statyczna: materiały i postęp działają w przeglądarce, logowanie i serwery API są wyłączone.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
