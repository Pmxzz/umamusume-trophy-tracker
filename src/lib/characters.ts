import type { Progress, Uma } from "./types";
import { releaseHasArrived, todayISO, type GlobalRelease } from "./release";

/** One checklist row. Alternate outfits stay on the character, not as extra rows. */
export type Character = {
  id: string;
  name: string;
  region: "global" | "jp";
  /** Set for a Japan server character with a known Global date. Absent once they are filed as Global. */
  globalRelease?: GlobalRelease;
  base: Uma;
  outfits: Uma[];
};

export type ReleaseMap = Record<string, GlobalRelease>;

export function buildCharacters(umas: Uma[], releases: ReleaseMap = {}): Character[] {
  const groups = new Map<string, Uma[]>();
  for (const uma of umas) {
    const list = groups.get(uma.characterId) ?? [];
    list.push(uma);
    groups.set(uma.characterId, list);
  }
  const characters: Character[] = [];
  for (const [id, outfits] of groups) {
    outfits.sort((a, b) => a.id.localeCompare(b.id));
    const base = outfits.find((outfit) => outfit.id.endsWith("01")) ?? outfits[0];
    const region = outfits.some((outfit) => outfit.region === "global") ? "global" : "jp";
    const scheduled = region === "jp" ? releases[id] : undefined;
    characters.push({ id, name: base.name, region, globalRelease: scheduled, base, outfits });
  }
  characters.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return characters;
}

export function characterHaystack(character: Character): string {
  return [character.name, ...character.outfits.map((outfit) => outfit.outfit)].join(" ").toLowerCase();
}

function aptitudeSignature(uma: Uma): string | null {
  return uma.aptitudes ? JSON.stringify(uma.aptitudes) : null;
}

/** Outfits the planner may train as. Empty when every visible card shares the original grades. */
export function trainingChoices(character: Character, showJapan: boolean, today = todayISO()): Uma[] {
  const visible = character.outfits.filter((outfit) => outfit.aptitudes && outfitAvailable(outfit, character, showJapan, today));
  const signatures = new Set(visible.map((outfit) => aptitudeSignature(outfit)));
  if (signatures.size <= 1) return [];
  return visible;
}

export function resolveTrainingOutfit(character: Character, outfitId: string | undefined, showJapan: boolean, today = todayISO()): Uma {
  const choices = trainingChoices(character, showJapan, today);
  if (choices.length > 0) {
    return choices.find((outfit) => outfit.id === outfitId) ?? choices.find((outfit) => outfit.id === character.base.id) ?? choices[0];
  }
  const pool = character.outfits.filter((outfit) => outfit.aptitudes && outfitAvailable(outfit, character, showJapan, today));
  return pool.find((outfit) => outfit.id === character.base.id) ?? pool[0] ?? character.base;
}

function outfitAvailable(outfit: Uma, character: Character, showJapan: boolean, today: string): boolean {
  if (showJapan || outfit.region !== "jp") return true;
  return character.region === "jp" && releaseHasArrived(character.globalRelease, today);
}

/** Union outfit-keyed checklists onto the character. Character keys are kept and merged. */
export function migrateProgress(progress: Progress, umas: Uma[]): Progress {
  const outfitToCharacter = new Map(umas.map((uma) => [uma.id, uma.characterId]));
  const characterIds = new Set(umas.map((uma) => uma.characterId));
  const next: Progress = {};
  for (const [key, trophies] of Object.entries(progress)) {
    if (!trophies || typeof trophies !== "object" || Array.isArray(trophies)) continue;
    const characterId = characterIds.has(key) ? key : outfitToCharacter.get(key);
    if (!characterId) continue;
    const row = next[characterId] ?? {};
    for (const [trophyId, value] of Object.entries(trophies)) {
      if (value) row[trophyId] = true;
    }
    if (Object.keys(row).length) next[characterId] = row;
  }
  return next;
}

export function migrateSelection(
  selectedId: string | undefined,
  umas: Uma[],
): { characterId?: string; outfitId?: string } {
  if (!selectedId) return {};
  const outfit = umas.find((uma) => uma.id === selectedId);
  if (outfit) return { characterId: outfit.characterId, outfitId: outfit.id };
  if (umas.some((uma) => uma.characterId === selectedId)) return { characterId: selectedId };
  return {};
}
