import { loadCatalogue } from "./catalogue.mjs";
import { publishBlockers } from "./readiness.mjs";

// Read-only overview for authors and reviewers: status of each material and what still
// blocks publication. It never changes files and never publishes anything.
const entries = await loadCatalogue();
if (entries.length === 0) console.log("Brak materiałów. Utwórz szkic: npm run new -- --id … --category … --topic …");

for (const { file, material, parseError } of entries) {
  if (parseError) {
    console.log(`✗ ${file}: niepoprawny JSON`);
    continue;
  }
  const blockers = publishBlockers(material);
  const label = `${file} [${material.status}/${material.reviewStatus}]`;
  if (blockers.length === 0) console.log(`✓ ${label}: spełnia wymagania publikacji${material.status === "published" ? "" : " (zmiana statusu na published wymaga decyzji właściciela)"}`);
  else console.log(`• ${label}: do publikacji brakuje:\n    - ${blockers.join("\n    - ")}`);
}
