import type { Progress } from "./types";

/** One umadump trophy_data.json record, after the fields this tracker reads. */
export type TrophyDataEntry = {
  trophyId: number;
  wins: { characterId: number; winCount: number }[];
};

export type TrophyImportSummary = {
  /** Character-trophy cells that were locked and are now won. */
  marked: number;
  /** Character-trophy cells in the file that were already won. */
  already: number;
  /** Distinct trophy_ids that exist in this tracker. */
  matchedTrophies: number;
  /** trophy_ids with no row in this tracker, in file order. */
  unmatchedTrophyIds: string[];
  /** Characters on a matched trophy that this tracker does not list. */
  unknownCharacterIds: string[];
};

export type TrophyImportMode = "merge" | "replace";

export function parseTrophyData(text: string): TrophyDataEntry[] {
  const source = text.replace(/^\uFEFF/, "").trim();
  if (!source) throw new Error("This file is empty.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error("This file is not valid JSON.");
  }

  if (isRecord(parsed) && "version" in parsed && "progress" in parsed) {
    throw new Error("This is a tracker backup. Use Import for that file. trophy_data.json is the list exported by umadump.");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("trophy_data.json should be a list of trophies, not a single object.");
  }

  return parsed.map((entry, index) => readEntry(entry, index + 1));
}

/**
 * Mark each matched win on the character who earned it.
 * Merge keeps every checklist cell the file does not mention. Replace keeps only the file's wins.
 * Win counts stay out of the save: a cell is won or locked, and this page has nowhere to show a count.
 */
export function applyTrophyData(
  progress: Progress,
  entries: readonly TrophyDataEntry[],
  mode: TrophyImportMode,
  knownTrophyIds: ReadonlySet<string>,
  knownCharacterIds: ReadonlySet<string>,
): { progress: Progress; summary: TrophyImportSummary } {
  const wins = new Map<string, Set<string>>();
  const unmatchedTrophyIds: string[] = [];
  const seenUnmatched = new Set<string>();
  const unknownCharacterIds: string[] = [];
  const seenUnknown = new Set<string>();
  const matched = new Set<string>();

  for (const entry of entries) {
    const trophyId = String(entry.trophyId);
    if (!knownTrophyIds.has(trophyId)) {
      if (!seenUnmatched.has(trophyId)) {
        seenUnmatched.add(trophyId);
        unmatchedTrophyIds.push(trophyId);
      }
      continue;
    }
    matched.add(trophyId);
    for (const win of entry.wins) {
      if (win.winCount <= 0) continue;
      const characterId = String(win.characterId);
      if (!knownCharacterIds.has(characterId)) {
        if (!seenUnknown.has(characterId)) {
          seenUnknown.add(characterId);
          unknownCharacterIds.push(characterId);
        }
        continue;
      }
      const row = wins.get(characterId) ?? new Set<string>();
      row.add(trophyId);
      wins.set(characterId, row);
    }
  }

  let marked = 0;
  let already = 0;
  for (const [characterId, trophyIds] of wins) {
    const had = progress[characterId] ?? {};
    for (const trophyId of trophyIds) {
      if (had[trophyId]) already += 1;
      else marked += 1;
    }
  }

  const next: Progress = mode === "replace" ? {} : cloneProgress(progress);
  for (const [characterId, trophyIds] of wins) {
    const row = { ...(next[characterId] ?? {}) };
    for (const trophyId of trophyIds) row[trophyId] = true;
    next[characterId] = row;
  }

  return {
    progress: next,
    summary: {
      marked,
      already,
      matchedTrophies: matched.size,
      unmatchedTrophyIds,
      unknownCharacterIds,
    },
  };
}

function readEntry(entry: unknown, index: number): TrophyDataEntry {
  if (!isRecord(entry)) throw new Error(`Entry ${index} is not a trophy object.`);
  if (!("trophy_id" in entry)) throw new Error(`Entry ${index} has no trophy_id.`);
  const trophyId = readWholeNumber(entry.trophy_id, `Entry ${index} trophy_id`);
  if (!("race_instance_info_array" in entry)) {
    throw new Error(`Entry ${index} (trophy_id ${trophyId}) has no race_instance_info_array.`);
  }
  if (!Array.isArray(entry.race_instance_info_array)) {
    throw new Error(`Entry ${index} (trophy_id ${trophyId}) race_instance_info_array should be a list.`);
  }

  const wins: TrophyDataEntry["wins"] = [];
  entry.race_instance_info_array.forEach((instance, instanceIndex) => {
    const place = `Entry ${index} (trophy_id ${trophyId}), race ${instanceIndex + 1}`;
    if (!isRecord(instance)) throw new Error(`${place} is not an object.`);
    if (!("race_instance_id" in instance)) throw new Error(`${place} has no race_instance_id.`);
    readWholeNumber(instance.race_instance_id, `${place} race_instance_id`);
    if (!("trophy_chara_info_array" in instance)) throw new Error(`${place} has no trophy_chara_info_array.`);
    if (!Array.isArray(instance.trophy_chara_info_array)) {
      throw new Error(`${place} trophy_chara_info_array should be a list.`);
    }
    instance.trophy_chara_info_array.forEach((chara, charaIndex) => {
      const who = `${place}, character ${charaIndex + 1}`;
      if (!isRecord(chara)) throw new Error(`${who} is not an object.`);
      if (!("chara_id" in chara)) throw new Error(`${who} has no chara_id.`);
      if (!("win_count" in chara)) throw new Error(`${who} has no win_count.`);
      wins.push({
        characterId: readWholeNumber(chara.chara_id, `${who} chara_id`),
        winCount: readWholeNumber(chara.win_count, `${who} win_count`),
      });
    });
  });

  return { trophyId, wins };
}

function readWholeNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`${label} should be a whole number.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneProgress(progress: Progress): Progress {
  const next: Progress = {};
  for (const [characterId, row] of Object.entries(progress)) next[characterId] = { ...row };
  return next;
}
