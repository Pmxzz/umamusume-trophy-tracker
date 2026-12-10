import type { Half, Trophy, Uma, Year } from "./types";

export const MONTHS = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const YEAR_LABEL: Record<Year, string> = {
  junior: "Junior",
  classic: "Classic",
  senior: "Senior",
};

export const SURFACE_LABEL = { turf: "Turf", dirt: "Dirt" } as const;
export const DISTANCE_LABEL = {
  sprint: "Sprint",
  mile: "Mile",
  medium: "Medium",
  long: "Long",
} as const;
export const STYLE_LABEL = {
  front: "Front Runner",
  pace: "Pace Chaser",
  late: "Late Surger",
  end: "End Closer",
} as const;

export function halfLabel(half: Half): string {
  return half === "early" ? "Early" : "Late";
}

export function yearsLabel(years: Year[]): string {
  return years.map((year) => YEAR_LABEL[year]).join(" & ");
}

export function whenLabel(trophy: Pick<Trophy, "years" | "month" | "half">): string {
  return `${yearsLabel(trophy.years)} · ${halfLabel(trophy.half)} ${MONTHS[trophy.month]}`;
}

export function directionLabel(direction: Trophy["direction"]): string {
  if (direction === "right") return "Right-handed";
  if (direction === "left") return "Left-handed";
  return "Straight";
}

export function courseLabel(course: Trophy["course"]): string {
  if (course === "inner") return "Inner";
  if (course === "outer") return "Outer";
  return "Standard";
}

export function umaLabel(uma: Pick<Uma, "name" | "outfit">): string {
  return `${uma.name} · ${uma.outfit}`;
}

export function calendarRank(trophy: Pick<Trophy, "years" | "month" | "half">): number {
  const year = trophy.years.includes("junior") ? 0 : trophy.years.includes("classic") ? 1 : 2;
  return year * 1000 + trophy.month * 10 + (trophy.half === "early" ? 0 : 1);
}

/** Case-insensitive substring match on the English name, short name, racecourse, and Japanese name when present. */
export function trophyMatches(trophy: Trophy, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const nameJa = (trophy as Trophy & { nameJa?: string }).nameJa;
  return [trophy.name, trophy.short, trophy.track, nameJa].some(
    (part) => typeof part === "string" && part.toLowerCase().includes(q),
  );
}

export function pct(done: number, total: number): string {
  if (total <= 0 || done <= 0) return "0%";
  const value = Math.round((1000 * done) / total) / 10;
  if (value === 0) return "<0.1%";
  return `${value}%`;
}
