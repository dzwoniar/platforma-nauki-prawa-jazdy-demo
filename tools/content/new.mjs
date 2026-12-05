import { mkdir, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { categoryDirectory, createDraft } from "./scaffold.mjs";
import { validateMaterial } from "./validator.mjs";

const { values } = parseArgs({
  options: { id: { type: "string" }, category: { type: "string" }, topic: { type: "string" }, mode: { type: "string" } },
});

try {
  const draft = createDraft({ id: values.id, category: values.category, topicId: values.topic, learningMode: values.mode });
  if (!validateMaterial(draft)) throw new Error(`szkic nie przechodzi schematu: ${JSON.stringify(validateMaterial.errors)}`);
  const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
  const directory = resolve(repoRoot, "content/packages", categoryDirectory(draft.category));
  await mkdir(directory, { recursive: true });
  const path = resolve(directory, `${draft.id}.json`);
  await writeFile(path, `${JSON.stringify(draft, null, 2)}\n`, { flag: "wx" });
  console.log(`Utworzono szkic ${relative(repoRoot, path)} (status: draft). Uzupełnij pola i sprawdź: npm run readiness`);
} catch (error) {
  console.error(error.code === "EEXIST" ? "Plik o tym id już istnieje; nie nadpisuję." : `Nie utworzono szkicu: ${error.message}`);
  console.error("Użycie: npm run new -- --id b-temat-01 --category B --topic temat [--mode theory|practice]");
  process.exitCode = 1;
}
