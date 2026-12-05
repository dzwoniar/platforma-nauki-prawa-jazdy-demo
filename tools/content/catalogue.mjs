import { readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
export const packageRoot = resolve(repoRoot, "content/packages");

async function findJsonFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await findJsonFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(path);
  }
  return files;
}

/** Every package file, with its parsed material or the JSON parse error. */
export async function loadCatalogue(root = packageRoot) {
  const entries = [];
  for (const path of (await findJsonFiles(root)).sort()) {
    const file = relative(repoRoot, path);
    try {
      entries.push({ file, material: JSON.parse(await readFile(path, "utf8")) });
    } catch (error) {
      entries.push({ file, parseError: error.message });
    }
  }
  return entries;
}
