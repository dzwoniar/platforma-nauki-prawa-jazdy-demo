// Creates a new material as an unpublishable draft: every field that needs a source, a
// reviewer or a rights decision starts empty, so nothing unverified can look approved.

export const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createDraft({ id, category, topicId, learningMode }) {
  if (!idPattern.test(id ?? "")) throw new Error("id: użyj małych liter, cyfr i myślników, np. b-pierwszenstwo-01");
  if (!["B", "C", "C+E"].includes(category)) throw new Error("category: B, C albo C+E");
  if (!idPattern.test(topicId ?? "")) throw new Error("topic: użyj małych liter, cyfr i myślników");
  const mode = category === "C+E" ? "practical-preparation" : (learningMode ?? "theory");
  if (category === "C+E" && learningMode && learningMode !== "practical-preparation") {
    throw new Error("C+E obsługuje tylko tryb practical-preparation");
  }
  if (category !== "C+E" && !["theory", "practice"].includes(mode)) throw new Error("mode: theory albo practice");
  return {
    id,
    category,
    learningMode: mode,
    topicId,
    status: "draft",
    reviewStatus: "unverified",
    source: null,
    officialContent: null,
    officialAnswer: null,
    explanation: null,
    reviewer: null,
    reviewedAt: null,
    rightsReview: null,
  };
}

export function categoryDirectory(category) {
  return category === "C+E" ? "c-e" : category.toLowerCase();
}
