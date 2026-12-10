import type { Progress, SaveFile, TargetGrade } from "./types";

const KEY = "umamusume-trophy-tracker-v1";

export const EMPTY_SAVE: SaveFile = { version: 1, progress: {} };

export function loadSave(): SaveFile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveFile>;
    if (parsed.version !== 1 || !parsed.progress || typeof parsed.progress !== "object") return EMPTY_SAVE;
    return {
      version: 1,
      progress: parsed.progress as Progress,
      selectedUmaId: parsed.selectedUmaId,
      target: parsed.target === "B" ? "B" : parsed.target === "A" ? "A" : undefined,
      affinity: typeof parsed.affinity === "number" ? parsed.affinity : undefined,
      showJapan: parsed.showJapan === true,
    };
  } catch {
    return EMPTY_SAVE;
  }
}

export function writeSave(save: SaveFile): void {
  localStorage.setItem(KEY, JSON.stringify(save));
}

export function downloadSave(save: SaveFile): void {
  const blob = new Blob([JSON.stringify({ ...save, exportedAt: new Date().toISOString() }, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const day = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `umamusume-trophies-${day}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function parseSave(text: string): SaveFile {
  const parsed = JSON.parse(text) as Partial<SaveFile>;
  if (parsed.version !== 1 || !parsed.progress || typeof parsed.progress !== "object" || Array.isArray(parsed.progress)) {
    throw new Error("This file is not a trophy-tracker backup (expected version 1).");
  }
  const progress: Progress = {};
  for (const [umaId, trophies] of Object.entries(parsed.progress)) {
    if (!trophies || typeof trophies !== "object" || Array.isArray(trophies)) continue;
    const kept: Record<string, true> = {};
    for (const [trophyId, value] of Object.entries(trophies)) {
      if (value) kept[trophyId] = true;
    }
    if (Object.keys(kept).length) progress[umaId] = kept;
  }
  return {
    version: 1,
    progress,
    selectedUmaId: typeof parsed.selectedUmaId === "string" ? parsed.selectedUmaId : undefined,
    target: parsed.target === "A" || parsed.target === "B" ? parsed.target : undefined,
    affinity: typeof parsed.affinity === "number" ? parsed.affinity : undefined,
    showJapan: parsed.showJapan === true,
  };
}

export function countUnlocked(progress: Progress, umaId: string): number {
  return Object.keys(progress[umaId] ?? {}).length;
}

export function isTarget(value: string | undefined): value is TargetGrade {
  return value === "A" || value === "B";
}
