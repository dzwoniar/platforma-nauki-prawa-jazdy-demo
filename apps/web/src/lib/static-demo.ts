// Tryb statycznej makiety (GitHub Pages): ten sam frontend, bez serwerów API i bez logowania.
// Włączany przy budowaniu przez NEXT_PUBLIC_STATIC_DEMO=1 (scripts/build-static-demo.mjs).
export const STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Adres katalogu materiałów: proxy API w pełnej wersji, plik JSON w makiecie. */
export function materialsUrl(category: string): string {
  return STATIC_DEMO
    ? `${BASE_PATH}/demo-data/materials-${category === "C+E" ? "ce" : category.toLowerCase()}.json`
    : `/api/materials?${new URLSearchParams({ category })}`;
}
