import type { CategoryCode } from "@/lib/demo-state";

export type PublishedMaterial = {
  id: string;
  category: CategoryCode;
  learningMode: "theory" | "practice" | "practical-preparation";
  topicId: string;
  source: { label: string; version: string; url: string; checkedAt: string };
  officialContent: string;
  officialAnswer: string;
  explanation: string;
  transferCheck?: TransferCheck;
  title?: string;
  illustration?: string;
};

export type TransferCheckOption = { id: string; text: string; correct: boolean; feedback: string };
export type TransferCheck = { scenario: string; question: string; options: TransferCheckOption[] };

/** Optional "apply the rule in a new situation" check: 2–4 options, unique ids, exactly one correct. */
export function parseTransferCheck(value: unknown): TransferCheck | null {
  if (!isRecord(value) || !nonEmpty(value.scenario) || !nonEmpty(value.question) || !Array.isArray(value.options)) return null;
  if (value.options.length < 2 || value.options.length > 4) return null;
  const options: TransferCheckOption[] = [];
  for (const option of value.options) {
    if (!isRecord(option) || !nonEmpty(option.id) || !nonEmpty(option.text) || typeof option.correct !== "boolean" || !nonEmpty(option.feedback)) return null;
    if (options.some((existing) => existing.id === option.id)) return null;
    options.push({ id: option.id, text: option.text, correct: option.correct, feedback: option.feedback });
  }
  if (options.filter((option) => option.correct).length !== 1) return null;
  return { scenario: value.scenario, question: value.question, options };
}

export function parseMaterialCatalog(value: unknown): PublishedMaterial[] | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const items: PublishedMaterial[] = [];
  const ids = new Set<string>();

  for (const candidate of value.items) {
    if (!isRecord(candidate) || !isCategory(candidate.category) || typeof candidate.id !== "string" || !candidate.id.trim()
      || typeof candidate.topicId !== "string" || !candidate.topicId.trim()
      || !isLearningMode(candidate.learningMode, candidate.category)
      || !nonEmpty(candidate.officialContent) || !nonEmpty(candidate.officialAnswer) || !nonEmpty(candidate.explanation)
      || !isRecord(candidate.source) || !nonEmpty(candidate.source.label) || !nonEmpty(candidate.source.version)
      || !isHttpUrl(candidate.source.url) || !isDate(candidate.source.checkedAt)) {
      return null;
    }
    if (ids.has(candidate.id)) return null;
    const transferCheck = candidate.transferCheck === undefined || candidate.transferCheck === null ? undefined : parseTransferCheck(candidate.transferCheck);
    if (transferCheck === null) return null;
    const title = typeof candidate.title === "string" && candidate.title.trim() ? candidate.title.trim().slice(0, 80) : undefined;
    const illustration = typeof candidate.illustration === "string" && /^[a-z0-9-]{1,40}$/.test(candidate.illustration) ? candidate.illustration : undefined;
    ids.add(candidate.id);
    items.push({
      id: candidate.id,
      category: candidate.category,
      learningMode: candidate.learningMode,
      topicId: candidate.topicId,
      source: {
        label: candidate.source.label,
        version: candidate.source.version,
        url: candidate.source.url,
        checkedAt: candidate.source.checkedAt,
      },
      officialContent: candidate.officialContent,
      officialAnswer: candidate.officialAnswer,
      explanation: candidate.explanation,
      ...(transferCheck ? { transferCheck } : {}),
      ...(title ? { title } : {}),
      ...(illustration ? { illustration } : {}),
    });
  }
  return items;
}

function isCategory(value: unknown): value is CategoryCode {
  return value === "B" || value === "C" || value === "C+E";
}

function isLearningMode(value: unknown, category: CategoryCode): value is PublishedMaterial["learningMode"] {
  if (category === "C+E") return value === "practical-preparation";
  return value === "theory" || value === "practice";
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const topicLabels: Record<string, string> = {
  "pierwszenstwo-skrzyzowanie-rownorzedne": "Pierwszeństwo na skrzyżowaniu",
  "piesi-przejscie": "Piesi",
  rowerzysci: "Rowerzyści",
};

export function topicLabel(topicId: string): string {
  return topicLabels[topicId] ?? topicId;
}

export type TopicGroup = { topicId: string; label: string; materials: PublishedMaterial[]; practised: number };

/** Groups materials by topic in catalogue order and counts materials with any recorded activity. */
export function groupByTopic(materials: readonly PublishedMaterial[], practisedIds: ReadonlySet<string>): TopicGroup[] {
  const groups = new Map<string, TopicGroup>();
  for (const material of materials) {
    const group = groups.get(material.topicId) ?? { topicId: material.topicId, label: topicLabel(material.topicId), materials: [], practised: 0 };
    group.materials.push(material);
    if (practisedIds.has(material.id)) group.practised += 1;
    groups.set(material.topicId, group);
  }
  return [...groups.values()];
}

/** Lesson title: the content title, or the first sentence of the approved answer. */
export function lessonTitle(material: Pick<PublishedMaterial, "title" | "officialAnswer">): string {
  if (material.title) return material.title;
  const sentence = material.officialAnswer.split(/(?<=[.!?])\s/)[0] ?? material.officialAnswer;
  return sentence.length > 60 ? `${sentence.slice(0, 57)}…` : sentence;
}

export const categorySlugs = { b: "B", c: "C", ce: "C+E" } as const satisfies Record<string, CategoryCode>;
export type CategorySlug = keyof typeof categorySlugs;

export function categoryFromSlug(slug: string): CategoryCode | null {
  return Object.hasOwn(categorySlugs, slug) ? categorySlugs[slug as CategorySlug] : null;
}

export function slugForCategory(category: CategoryCode): CategorySlug {
  return category === "C+E" ? "ce" : category === "C" ? "c" : "b";
}
