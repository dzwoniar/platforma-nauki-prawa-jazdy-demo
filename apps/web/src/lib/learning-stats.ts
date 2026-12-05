import type { PublishedMaterial } from "@/lib/material-catalog";
import type { MaterialProgress, ProgressLog } from "@/lib/progress-log";

export type LessonStatus = "new" | "started" | "review" | "mastered";

/** review: latest signal was a miss; mastered: passed a check (or a correct answer) since; started: anything else. */
export function lessonStatus(progress: MaterialProgress | undefined): LessonStatus {
  if (!progress) return "new";
  if (progress.needsReview) return "review";
  if (progress.checksPassed > 0 || progress.correctAnswers > 0) return "mastered";
  return "started";
}

/** Friendly points: 10 for each passed check or correct answer, 5 for "rozumiem". */
export function learningPoints(log: ProgressLog): number {
  return log.events.reduce((sum, event) => {
    if ((event.activityType === "scenario-check" || event.activityType === "answer") && event.correct) return sum + 10;
    if (event.activityType === "explanation-check") return sum + 5;
    return sum;
  }, 0);
}

function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Consecutive days with any activity, counting back from today (or yesterday, so a streak survives until midnight). */
export function streakDays(log: ProgressLog, now = new Date()): number {
  const days = new Set(log.events.map((event) => localDay(new Date(event.occurredAt))));
  const cursor = new Date(now);
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(localDay(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** What "Ucz się dalej" opens: the longest-waiting review, then the first new lesson, then the first not yet mastered. */
export function nextLesson(materials: readonly PublishedMaterial[], progress: ReadonlyMap<string, MaterialProgress>): PublishedMaterial | null {
  const reviews = materials
    .filter((material) => lessonStatus(progress.get(material.id)) === "review")
    .sort((a, b) => Date.parse(progress.get(a.id)!.lastActivityAt) - Date.parse(progress.get(b.id)!.lastActivityAt));
  return reviews[0]
    ?? materials.find((material) => lessonStatus(progress.get(material.id)) === "new")
    ?? materials.find((material) => lessonStatus(progress.get(material.id)) !== "mastered")
    ?? null;
}

/** The lesson after this one in catalogue order, or null at the end. */
export function lessonAfter(materials: readonly PublishedMaterial[], id: string): PublishedMaterial | null {
  const index = materials.findIndex((material) => material.id === id);
  return index >= 0 && index + 1 < materials.length ? materials[index + 1] : null;
}

export type ExplanationBlock =
  | { kind: "text"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "callout"; label: string; text: string };

const calloutLabels = ["Wyjątek", "Najczęstszy błąd", "Uwaga", "Typowy błąd"];

/** Turns the plain-text explanation into blocks: paragraphs, "1. 2. 3." steps and "Wyjątek: …" callouts. */
export function explanationBlocks(explanation: string): ExplanationBlock[] {
  const blocks: ExplanationBlock[] = [];
  for (const paragraph of explanation.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)) {
    const lines = paragraph.split("\n").map((line) => line.trim()).filter(Boolean);
    const stepLines = lines.filter((line) => /^\d+[.)]\s/.test(line));
    if (stepLines.length > 0) {
      const intro = lines.filter((line) => !/^\d+[.)]\s/.test(line));
      if (intro.length > 0) blocks.push({ kind: "text", text: intro.join(" ") });
      blocks.push({ kind: "steps", items: stepLines.map((line) => line.replace(/^\d+[.)]\s/, "")) });
      continue;
    }
    const label = calloutLabels.find((candidate) => paragraph.startsWith(`${candidate}:`));
    if (label) blocks.push({ kind: "callout", label, text: paragraph.slice(label.length + 1).trim() });
    else blocks.push({ kind: "text", text: lines.join(" ") });
  }
  return blocks;
}
