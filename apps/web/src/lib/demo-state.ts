export const DEMO_STORAGE_KEY = "platforma.demo.v1";
export const DEMO_STORAGE_UNAVAILABLE = "__platforma_demo_storage_unavailable__";

const demoStorageEvent = "platforma-demo-storage-change";

export function subscribeToDemoStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(demoStorageEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(demoStorageEvent, onChange);
  };
}

export function getDemoStorageSnapshot(): string | null {
  try {
    return window.localStorage.getItem(DEMO_STORAGE_KEY);
  } catch {
    return DEMO_STORAGE_UNAVAILABLE;
  }
}

export function getServerDemoStorageSnapshot() {
  return null;
}

export function notifyDemoStorageChanged() {
  window.dispatchEvent(new Event(demoStorageEvent));
}

export const categoryCodes = ["B", "C", "C+E"] as const;
export type CategoryCode = (typeof categoryCodes)[number];

export const learningFormats = ["text", "diagram", "animation", "audio"] as const;
export type LearningFormat = (typeof learningFormats)[number];

export type DemoDiagnosis = {
  goal: "within-month" | "within-quarter" | "later" | "unsure";
  confidence: number;
  difficultAreas: string;
  formats: LearningFormat[];
  firstStep: "answer-first" | "explanation-first";
};

export type DemoState = {
  version: 1;
  category: CategoryCode;
  savedAt: string;
  diagnosis?: DemoDiagnosis;
};

export function parseDemoState(raw: string | null): DemoState | null {
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 1 || !isCategory(value.category)) return null;
    if (typeof value.savedAt !== "string") return null;
    if (value.diagnosis === undefined) {
      return { version: 1, category: value.category, savedAt: value.savedAt };
    }

    const diagnosis = value.diagnosis;
    if (!isRecord(diagnosis)) return null;
    if (!isGoal(diagnosis.goal)) return null;
    if (typeof diagnosis.confidence !== "number" || !Number.isInteger(diagnosis.confidence) || diagnosis.confidence < 1 || diagnosis.confidence > 5) return null;
    if (typeof diagnosis.difficultAreas !== "string" || diagnosis.difficultAreas.length > 240) return null;
    if (!Array.isArray(diagnosis.formats) || diagnosis.formats.length === 0 || !diagnosis.formats.every(isLearningFormat)) return null;
    if (diagnosis.firstStep !== "answer-first" && diagnosis.firstStep !== "explanation-first") return null;

    return {
      version: 1,
      category: value.category,
      savedAt: value.savedAt,
      diagnosis: {
        goal: diagnosis.goal,
        confidence: diagnosis.confidence,
        difficultAreas: diagnosis.difficultAreas,
        formats: diagnosis.formats,
        firstStep: diagnosis.firstStep,
      },
    };
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCategory(value: unknown): value is CategoryCode {
  return categoryCodes.some((category) => category === value);
}

function isGoal(value: unknown): value is DemoDiagnosis["goal"] {
  return value === "within-month" || value === "within-quarter" || value === "later" || value === "unsure";
}

function isLearningFormat(value: unknown): value is LearningFormat {
  return learningFormats.some((format) => format === value);
}
