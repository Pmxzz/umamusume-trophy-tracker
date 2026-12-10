import { umas } from "../data";
import { migrateProgress, migrateSelection } from "./characters";
import type { Progress, SaveFile, ShelfDensity, ShelfSort, TargetGrade } from "./types";

const KEY = "umamusume-trophy-tracker-v1";

export const EMPTY_SAVE: SaveFile = { version: 1, progress: {} };

export function loadSave(): SaveFile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveFile>;
    if (parsed.version !== 1 || !parsed.progress || typeof parsed.progress !== "object") return EMPTY_SAVE;
    return normalizeSave(parsed);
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
  return normalizeSave(parsed);
}

function normalizeSave(parsed: Partial<SaveFile>): SaveFile {
  const raw: Progress = {};
  for (const [umaId, trophies] of Object.entries(parsed.progress ?? {})) {
    if (!trophies || typeof trophies !== "object" || Array.isArray(trophies)) continue;
    const kept: Record<string, true> = {};
    for (const [trophyId, value] of Object.entries(trophies)) {
      if (value) kept[trophyId] = true;
    }
    if (Object.keys(kept).length) raw[umaId] = kept;
  }
  const selection = migrateSelection(typeof parsed.selectedUmaId === "string" ? parsed.selectedUmaId : undefined, umas);
  const explicitOutfit = typeof parsed.trainingOutfitId === "string" ? parsed.trainingOutfitId : undefined;
  return {
    version: 1,
    progress: migrateProgress(raw, umas),
    selectedUmaId: selection.characterId,
    trainingOutfitId: explicitOutfit ?? selection.outfitId,
    target: parsed.target === "A" || parsed.target === "B" ? parsed.target : undefined,
    affinity: typeof parsed.affinity === "number" ? parsed.affinity : undefined,
    showJapan: parsed.showJapan === true,
    shelfColumns: readShelfColumns(parsed.shelfColumns),
    shelfDensity: readShelfDensity(parsed.shelfDensity),
    shelfSort: readShelfSort(parsed.shelfSort),
    hideWon: parsed.hideWon === true,
  };
}

export function readShelfColumns(value: unknown): number | "auto" {
  if (value === "auto") return "auto";
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.min(20, Math.max(3, Math.round(value)));
  }
  return 3;
}

export function readShelfSort(value: unknown): ShelfSort {
  return value === "ingame" ? "ingame" : "calendar";
}

export function readShelfDensity(value: unknown): ShelfDensity {
  if (value === "medium" || value === "compact" || value === "room") return value;
  return "room";
}

export function countUnlocked(progress: Progress, umaId: string): number {
  return Object.keys(progress[umaId] ?? {}).length;
}

/** Mark every listed trophy won or locked for one character. Other characters and other trophies stay as they are. */
export function applyGrade(progress: Progress, characterId: string, trophyIds: readonly string[], won: boolean): Progress {
  const row = { ...(progress[characterId] ?? {}) };
  for (const id of trophyIds) {
    if (won) row[id] = true;
    else delete row[id];
  }
  return { ...progress, [characterId]: row };
}

export function isTarget(value: string | undefined): value is TargetGrade {
  return value === "A" || value === "B";
}
