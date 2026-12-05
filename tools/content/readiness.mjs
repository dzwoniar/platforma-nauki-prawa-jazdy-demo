// What still blocks a material from being published. Mirrors the schema's publish rules in
// plain language so an author or reviewer sees the next step, not a JSON Schema error.

const nonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function publishBlockers(material) {
  const blockers = [];
  const source = material.source ?? {};
  if (!nonEmpty(source.label)) blockers.push("źródło: brak nazwy (source.label)");
  if (!nonEmpty(source.version)) blockers.push("źródło: brak wersji (source.version)");
  if (!nonEmpty(source.url)) blockers.push("źródło: brak adresu (source.url)");
  if (!isDate(source.checkedAt)) blockers.push("źródło: brak daty sprawdzenia (source.checkedAt)");
  if (!nonEmpty(material.officialContent)) blockers.push("brak wiernej treści źródłowej (officialContent)");
  if (!nonEmpty(material.officialAnswer)) blockers.push("brak zatwierdzonej odpowiedzi (officialAnswer)");
  if (!nonEmpty(material.explanation)) blockers.push("brak wyjaśnienia (explanation)");
  if (material.reviewStatus !== "verified") blockers.push("brak weryfikacji merytorycznej (reviewStatus musi być verified)");
  if (!nonEmpty(material.reviewer)) blockers.push("brak recenzenta merytorycznego (reviewer)");
  if (!isDate(material.reviewedAt)) blockers.push("brak daty review (reviewedAt)");
  if (material.rightsReview?.status !== "cleared") blockers.push("prawa do treści niepotwierdzone (rightsReview.status musi być cleared)");
  if (material.category === "C+E" && material.learningMode !== "practical-preparation") {
    blockers.push("C+E wymaga trybu practical-preparation");
  }
  return blockers;
}

/** Repository-level checks the per-file schema cannot express. */
export function catalogueProblems(entries) {
  const problems = [];
  const seen = new Map();
  for (const { file, material } of entries) {
    if (typeof material?.id !== "string") continue;
    const expected = `${material.id}.json`;
    if (!file.endsWith(`/${expected}`) && file !== expected) problems.push(`${file}: nazwa pliku powinna brzmieć ${expected}`);
    if (seen.has(material.id)) problems.push(`${file}: id "${material.id}" jest już użyte w ${seen.get(material.id)}`);
    else seen.set(material.id, file);
    const optionIds = (material.transferCheck?.options ?? []).map((option) => option?.id);
    if (new Set(optionIds).size !== optionIds.length) problems.push(`${file}: transferCheck.options mają powtórzone id`);
  }
  return problems;
}
