export const GRADES = ["G", "F", "E", "D", "C", "B", "A", "S"] as const;
export type Grade = (typeof GRADES)[number];
export type TargetGrade = "A" | "B";

export const SURFACE_KEYS = ["turf", "dirt"] as const;
export const DISTANCE_KEYS = ["sprint", "mile", "medium", "long"] as const;
export const STYLE_KEYS = ["front", "pace", "late", "end"] as const;
export type Surface = (typeof SURFACE_KEYS)[number];
export type Distance = (typeof DISTANCE_KEYS)[number];
export type Style = (typeof STYLE_KEYS)[number];
export type AptitudeKey = Surface | Distance | Style;

export type Year = "junior" | "classic" | "senior";
export type Half = "early" | "late";
export type RaceGrade = "G1" | "G2" | "G3";

export type Aptitudes = Record<AptitudeKey, Grade>;

export type Trophy = {
  id: string;
  name: string;
  short: string;
  grade: RaceGrade;
  surface: Surface;
  distance: number;
  distanceCategory: Distance;
  track: string;
  direction: "right" | "left" | "straight";
  course: "inner" | "outer" | "standard";
  month: number;
  half: Half;
  years: Year[];
  fillyOnly: boolean;
  fansToEnter: number;
  fansForWin: number;
  roomOrder: number;
};

export type Uma = {
  id: string;
  characterId: string;
  name: string;
  outfit: string;
  rarity: number;
  globalSince: string | null;
  region: "global" | "jp";
  strategy: Style | null;
  strategyLabel: string;
  /** False only when the source has no aptitude block for this outfit. */
  aptitudesKnown: boolean;
  aptitudes: Aptitudes | null;
};

export type Progress = Record<string, Record<string, true>>;

export type SaveFile = {
  version: 1;
  exportedAt?: string;
  progress: Progress;
  /** Character id. Older backups stored an outfit id; those are migrated on load. */
  selectedUmaId?: string;
  /** Outfit used for aptitude math when that character's cards disagree. */
  trainingOutfitId?: string;
  target?: TargetGrade;
  affinity?: number;
  /** Absent or false keeps Japan server characters hidden. The key stays showJapan so older backups still load. */
  showJapan?: boolean;
  /** 3–20, or "auto" to fit the trophies in the shelf viewport. Absent means 3. */
  shelfColumns?: number | "auto";
  /** Absent means the in-game room size. */
  shelfDensity?: ShelfDensity;
  /** Absent means career-calendar order within each grade. */
  shelfSort?: ShelfSort;
  /** Absent or false keeps already-won races visible (grey) on the planner. */
  hideWon?: boolean;
};

export type ShelfSort = "calendar" | "ingame";

export type ShelfDensity = "room" | "medium" | "compact";
