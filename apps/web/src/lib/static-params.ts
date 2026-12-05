import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STATIC_DEMO } from "@/lib/static-demo";
import { categorySlugs, slugForCategory } from "@/lib/material-catalog";

// Tylko dla makiety: lista stron do wygenerowania z content/packages (te same pliki, które serwuje learning-api).
// scripts/build-static-demo.mjs podpina te funkcje jako generateStaticParams na czas statycznego buildu.
// W pełnej wersji strony renderują się na żądanie, więc zwracamy pustą listę.

type Material = { id: string; category: "B" | "C" | "C+E"; status: string };

export function publishedMaterials(): Material[] {
  if (!STATIC_DEMO) return [];
  const root = join(process.cwd(), "..", "..", "content", "packages");
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".json") ? [join(dir, entry.name)] : [],
    );
  return walk(root)
    .map((file) => JSON.parse(readFileSync(file, "utf8")) as Material)
    .filter((material) => material.status === "published");
}

export function categoryParams() {
  return STATIC_DEMO ? Object.keys(categorySlugs).map((kategoria) => ({ kategoria })) : [];
}

export function lessonParams() {
  return publishedMaterials().map((material) => ({ kategoria: slugForCategory(material.category), lekcja: material.id }));
}
