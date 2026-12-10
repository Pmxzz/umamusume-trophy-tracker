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
  strategy: Style;
  strategyLabel: string;
  aptitudes: Aptitudes;
};

export type Progress = Record<string, Record<string, true>>;

export type SaveFile = {
  version: 1;
  exportedAt?: string;
  progress: Progress;
  selectedUmaId?: string;
  target?: TargetGrade;
  affinity?: number;
};
