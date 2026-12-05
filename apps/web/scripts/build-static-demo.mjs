// Buduje statyczną makietę do out/ (GitHub Pages).
// 1. Zapisuje opublikowane materiały z content/packages jako public/demo-data/materials-<kategoria>.json
//    (to samo filtrowanie co learning-api: tylko status "published").
// 2. Na czas buildu odkłada trasy serwerowe (API, podgląd recenzenta, proxy), których eksport statyczny nie obsługuje.
// 3. Uruchamia `next build` z NEXT_PUBLIC_STATIC_DEMO=1 i przywraca odłożone pliki, także po błędzie.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const web = join(import.meta.dirname, "..");
const packages = join(web, "..", "..", "content", "packages");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".json") ? [join(dir, e.name)] : []);
const published = walk(packages).map((f) => JSON.parse(readFileSync(f, "utf8"))).filter((m) => m.status === "published");

const fields = ["id", "category", "learningMode", "topicId", "source", "officialContent", "officialAnswer", "explanation", "transferCheck", "title", "illustration"];
const dataDir = join(web, "public", "demo-data");
mkdirSync(dataDir, { recursive: true });
for (const [code, slug] of [["B", "b"], ["C", "c"], ["C+E", "ce"]]) {
  const items = published.filter((m) => m.category === code).map((m) => Object.fromEntries(fields.filter((k) => m[k] !== undefined).map((k) => [k, m[k]])));
  writeFileSync(join(dataDir, `materials-${slug}.json`), JSON.stringify({ items }, null, 2) + "\n");
  console.log(`demo-data/materials-${slug}.json: ${items.length}`);
}

// Foldery z prefiksem "_" Next pomija przy routingu, a proxy działa tylko pod nazwą proxy.ts.
const aside = [
  ["src/app/api", "src/app/_static-demo-aside-api"],
  ["src/app/podglad", "src/app/_static-demo-aside-podglad"],
  ["src/proxy.ts", "src/static-demo-aside-proxy.ts"],
].map(([from, to]) => [join(web, from), join(web, to)]);
for (const [from, to] of aside) if (existsSync(from)) renameSync(from, to);

// Strony dynamiczne dostają generateStaticParams tylko na czas tego buildu, żeby tryb serwera
// (next start, Docker) zostawał dokładnie taki jak bez makiety.
const staticParams = [
  ["src/app/nauka/[kategoria]/page.tsx", "categoryParams"],
  ["src/app/nauka/[kategoria]/[lekcja]/page.tsx", "lessonParams"],
].map(([file, fn]) => [join(web, file), fn]);
const originals = new Map();
for (const [file, fn] of staticParams) {
  const source = readFileSync(file, "utf8");
  originals.set(file, source);
  writeFileSync(file, `${source}
export { ${fn} as generateStaticParams } from "@/lib/static-params";
`);
}
try {
  execSync("npx next build", { cwd: web, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_STATIC_DEMO: "1", NEXT_PUBLIC_BASE_PATH: basePath } });
} finally {
  for (const [from, to] of aside) if (existsSync(to)) renameSync(to, from);
  for (const [file, source] of originals) writeFileSync(file, source);
}

// 4. Next 16 zapisuje segmenty prefetch jako foldery (__next.nauka/$d$kategoria/__PAGE__.txt), a klient pyta
//    o nazwę z kropkami (__next.nauka.$d$kategoria.__PAGE__.txt). Statyczny hosting nie mapuje jednego na drugie,
//    więc kopiujemy każdy plik także pod płaską nazwą.
function flattenSegments(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith("__next.")) {
      const files = walkAll(full);
      for (const file of files) {
        const rel = file.slice(full.length + 1).split(/[\\/]/).join(".");
        copyFileSync(file, join(dir, `${entry.name}.${rel}`));
      }
    } else {
      flattenSegments(full);
    }
  }
}
const walkAll = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walkAll(join(d, n)) : [join(d, n)]));
flattenSegments(join(web, "out"));
writeFileSync(join(web, "out", ".nojekyll"), "");
console.log("out/: segmenty prefetch spłaszczone, .nojekyll dodany");
