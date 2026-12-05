import { loadCatalogue } from "./catalogue.mjs";
import { catalogueProblems } from "./readiness.mjs";
import { validateMaterial } from "./validator.mjs";

const entries = await loadCatalogue();
const problems = [];

for (const entry of entries) {
  if (entry.parseError) {
    problems.push(`${entry.file}: invalid JSON (${entry.parseError})`);
  } else if (!validateMaterial(entry.material)) {
    problems.push(`${entry.file}: ${validateMaterial.errors?.map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ")}`);
  }
}
problems.push(...catalogueProblems(entries.filter((entry) => !entry.parseError)));

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`Content validation failed with ${problems.length} problem(s).`);
  process.exitCode = 1;
} else if (entries.length === 0) {
  console.log("Material schema is valid. No content packages are ready for validation yet.");
} else {
  console.log(`Validated ${entries.length} content package(s).`);
}
