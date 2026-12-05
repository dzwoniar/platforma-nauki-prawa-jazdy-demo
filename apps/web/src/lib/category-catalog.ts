const categoryCodes = ["B", "C", "C+E"] as const;
type CatalogCategoryCode = (typeof categoryCodes)[number];

export type CatalogCategory = {
  code: CatalogCategoryCode;
  name: string;
  scope: "theory-and-practice" | "practical-preparation";
};

const categoryScopes = ["theory-and-practice", "practical-preparation"] as const;

export function parseCategoryCatalog(value: unknown): CatalogCategory[] | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;

  const items: CatalogCategory[] = [];
  for (const candidate of value.items) {
    if (
      !isRecord(candidate)
      || !categoryCodes.includes(candidate.code as CatalogCategoryCode)
      || typeof candidate.name !== "string"
      || candidate.name.trim().length === 0
      || !categoryScopes.includes(candidate.scope as CatalogCategory["scope"])
    ) {
      return null;
    }
    items.push({
      code: candidate.code as CatalogCategoryCode,
      name: candidate.name,
      scope: candidate.scope as CatalogCategory["scope"],
    });
  }

  const codes = new Set(items.map((item) => item.code));
  if (items.length !== categoryCodes.length || codes.size !== categoryCodes.length) return null;
  return items;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
