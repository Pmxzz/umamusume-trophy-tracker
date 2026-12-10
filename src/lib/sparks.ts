import type { AptitudeKey, Grade, Style, TargetGrade, Trophy, Uma } from "./types";
import { DISTANCE_LABEL, STYLE_LABEL, SURFACE_LABEL } from "./format";
import { GRADES } from "./types";

/** Stars required at career start for +1, +2, +3, +4 aptitude grades. */
export const STAR_THRESHOLDS = [0, 1, 4, 7, 10] as const;

/**
 * Community-measured chance a pink spark procs at one inspiration event
 * before affinity, for a parent. Grandparents use half of this.
 * Sources: uma.guide Sparks & Inheritance; umareference Chance of Inheriting Sparks
 * (updated 26 Aug 2026). Not an official Cygames table.
 */
export const PINK_PROC_BASE = { 1: 0.01, 2: 0.03, 3: 0.05 } as const;

export type InitialPlan = {
  /** Grades still needed to hit the target. */
  gap: number;
  /** Grades the initial inheritance can cover (capped at +4, and never into S). */
  initialGrades: number;
  /** Pink-spark stars required to get `initialGrades`. */
  stars: number;
  /** Grades that remain for Classic/Senior inspiration after those stars. */
  inspire: number;
};

export function gradeIndex(grade: Grade): number {
  return GRADES.indexOf(grade);
}

export function gapBetween(current: Grade, target: TargetGrade): number {
  return Math.max(0, gradeIndex(target) - gradeIndex(current));
}

/** How far pink stars move an aptitude at the career-start inheritance. */
export function gradesFromStars(stars: number): number {
  if (stars >= 10) return 4;
  if (stars >= 7) return 3;
  if (stars >= 4) return 2;
  if (stars >= 1) return 1;
  return 0;
}

export function initialPlan(gap: number): InitialPlan {
  const initialGrades = Math.min(Math.max(gap, 0), 4);
  const stars = STAR_THRESHOLDS[initialGrades];
  return { gap, initialGrades, stars, inspire: gap - initialGrades };
}

export function sparkCountForStars(stars: number): number {
  if (stars <= 0) return 0;
  return Math.ceil(stars / 3);
}

/** Split `total` stars across `count` sparks of 1–3★, preferring 3★. */
export function starSplit(total: number, count: number): number[] {
  if (count === 0) return [];
  if (total < count || total > count * 3) {
    throw new Error(`Cannot split ${total} stars into ${count} sparks`);
  }
  const parts = Array.from({ length: count }, () => 1);
  let left = total - count;
  for (let i = 0; i < count && left > 0; i += 1) {
    const add = Math.min(2, left);
    parts[i] += add;
    left -= add;
  }
  return parts.sort((a, b) => b - a);
}

export type StyleChoice = {
  key: Style;
  label: string;
  current: Grade;
  plan: InitialPlan;
};

export function chooseStyle(uma: Uma, target: TargetGrade): StyleChoice {
  const aptitudes = uma.aptitudes;
  if (!aptitudes || uma.aptitudesKnown === false) {
    throw new Error("This outfit has no published aptitudes.");
  }
  const styles: Style[] = ["front", "pace", "late", "end"];
  const ranked = styles.map((key) => ({
    key,
    label: STYLE_LABEL[key],
    current: aptitudes[key],
    plan: initialPlan(gapBetween(aptitudes[key], target)),
    defaultRank: uma.strategy === key ? 0 : 1,
  }));
  ranked.sort(
    (a, b) =>
      a.plan.inspire - b.plan.inspire ||
      a.plan.stars - b.plan.stars ||
      a.defaultRank - b.defaultRank ||
      a.key.localeCompare(b.key),
  );
  const best = ranked[0];
  return { key: best.key, label: best.label, current: best.current, plan: best.plan };
}

export type AptNeed = {
  key: AptitudeKey;
  label: string;
  kind: "surface" | "distance" | "style";
  current: Grade;
  plan: InitialPlan;
};

export function aptitudeLabel(key: AptitudeKey): string {
  if (key === "turf" || key === "dirt") return SURFACE_LABEL[key];
  if (key === "sprint" || key === "mile" || key === "medium" || key === "long") return DISTANCE_LABEL[key];
  return STYLE_LABEL[key];
}

function kindOf(key: AptitudeKey): AptNeed["kind"] {
  if (key === "turf" || key === "dirt") return "surface";
  if (key === "front" || key === "pace" || key === "late" || key === "end") return "style";
  return "distance";
}

export function needsForRaces(uma: Uma, races: Trophy[], target: TargetGrade, style: StyleChoice): AptNeed[] {
  const aptitudes = uma.aptitudes;
  if (!aptitudes) throw new Error("This outfit has no published aptitudes.");
  const keys = new Set<AptitudeKey>([style.key]);
  for (const race of races) {
    keys.add(race.surface);
    keys.add(race.distanceCategory);
  }
  const order: AptitudeKey[] = ["turf", "dirt", "sprint", "mile", "medium", "long", "front", "pace", "late", "end"];
  return order
    .filter((key) => keys.has(key))
    .map((key) => ({
      key,
      label: aptitudeLabel(key),
      kind: kindOf(key),
      current: aptitudes[key],
      plan: initialPlan(gapBetween(aptitudes[key], target)),
    }));
}

export type PackedSpark = { aptitude: AptitudeKey; label: string; stars: 1 | 2 | 3; role: "parent" | "grandparent" };

export type PackedNeed = AptNeed & {
  sparksUsed: number;
  starsBrought: number;
  gradesGained: number;
  inspireLeft: number;
  split: number[];
};

export type LegacySlot = {
  role: "parent" | "grandparent";
  spark: PackedSpark | null;
};

/** One borrowed parent: her pink spark plus one from each of her two parents. */
export type Legacy = {
  index: 1 | 2;
  slots: [LegacySlot, LegacySlot, LegacySlot];
  sparks: number;
  stars: number;
};

export type PackResult = {
  needs: PackedNeed[];
  sparks: PackedSpark[];
  legacies: [Legacy, Legacy];
  slotsUsed: number;
  starsBrought: number;
  inspirationGrades: number;
  fitsFullBudget: boolean;
};

/**
 * Place sparks into 2 legacies × 3 slots (parent, grandparent, grandparent).
 * Each slot is one pink spark of 1–3★, so a legacy is at most 9★ and a career at most 18★.
 */
export function assignLegacies(sparks: PackedSpark[]): [Legacy, Legacy] {
  const parents = sparks.filter((spark) => spark.role === "parent");
  const grandparents = sparks.filter((spark) => spark.role === "grandparent");
  if (sparks.length > 6 || parents.length > 2 || grandparents.length > 4) {
    throw new Error("A career has two legacies and six pink sparks");
  }
  const gpByLegacy: PackedSpark[][] = [[], []];
  grandparents.forEach((spark, index) => gpByLegacy[index % 2].push(spark));
  return [0, 1].map((index) => {
    const slots: [LegacySlot, LegacySlot, LegacySlot] = [
      { role: "parent", spark: parents[index] ?? null },
      { role: "grandparent", spark: gpByLegacy[index][0] ?? null },
      { role: "grandparent", spark: gpByLegacy[index][1] ?? null },
    ];
    for (const slot of slots) {
      if (!slot.spark) continue;
      if (slot.spark.role !== slot.role || slot.spark.stars < 1 || slot.spark.stars > 3) {
        throw new Error("A legacy slot holds one pink spark of 1–3★");
      }
    }
    const filled = slots.filter((slot) => slot.spark);
    const stars = filled.reduce((sum, slot) => sum + (slot.spark?.stars ?? 0), 0);
    if (filled.length > 3 || stars > 9) throw new Error("A legacy is at most 3 pink sparks and 9★");
    return { index: (index + 1) as 1 | 2, slots, sparks: filled.length, stars };
  }) as [Legacy, Legacy];
}

function applyCount(need: AptNeed, count: number): { starsUsed: number; inspireLeft: number } | null {
  if (need.plan.gap === 0) {
    return count === 0 ? { starsUsed: 0, inspireLeft: 0 } : null;
  }
  if (count === 0) return { starsUsed: 0, inspireLeft: need.plan.gap };
  const wanted = Math.min(need.plan.stars, count * 3);
  if (wanted < count) return null;
  return { starsUsed: wanted, inspireLeft: need.plan.gap - gradesFromStars(wanted) };
}

/**
 * Pack pink sparks into 2 legacies × 3 slots (one parent spark and two grandparent sparks).
 * Each slot is a single aptitude of 1–3★. Exact DP: minimize grades still missing, then stars, then slots.
 */
export function packSparks(needs: AptNeed[], slots = 6): PackResult {
  const active = needs.filter((need) => need.plan.gap > 0);
  const n = active.length;
  const INF = 1_000_000;
  const inspire = Array.from({ length: n + 1 }, () => Array<number>(slots + 1).fill(INF));
  const stars = Array.from({ length: n + 1 }, () => Array<number>(slots + 1).fill(INF));
  const prevCount = Array.from({ length: n + 1 }, () => Array<number>(slots + 1).fill(-1));
  const prevSlots = Array.from({ length: n + 1 }, () => Array<number>(slots + 1).fill(-1));
  inspire[0][0] = 0;
  stars[0][0] = 0;

  for (let i = 0; i < n; i += 1) {
    const need = active[i];
    const maxCount = Math.min(slots, sparkCountForStars(need.plan.stars));
    for (let used = 0; used <= slots; used += 1) {
      if (inspire[i][used] >= INF) continue;
      for (let count = 0; count <= maxCount && used + count <= slots; count += 1) {
        const applied = applyCount(need, count);
        if (!applied) continue;
        const slot = used + count;
        const nextInspire = inspire[i][used] + applied.inspireLeft;
        const nextStars = stars[i][used] + applied.starsUsed;
        const better =
          nextInspire < inspire[i + 1][slot] ||
          (nextInspire === inspire[i + 1][slot] && nextStars < stars[i + 1][slot]);
        if (better) {
          inspire[i + 1][slot] = nextInspire;
          stars[i + 1][slot] = nextStars;
          prevCount[i + 1][slot] = count;
          prevSlots[i + 1][slot] = used;
        }
      }
    }
  }

  let bestSlot = -1;
  for (let slot = 0; slot <= slots; slot += 1) {
    if (inspire[n][slot] >= INF) continue;
    if (
      bestSlot < 0 ||
      inspire[n][slot] < inspire[n][bestSlot] ||
      (inspire[n][slot] === inspire[n][bestSlot] && stars[n][slot] < stars[n][bestSlot]) ||
      (inspire[n][slot] === inspire[n][bestSlot] && stars[n][slot] === stars[n][bestSlot] && slot < bestSlot)
    ) {
      bestSlot = slot;
    }
  }
  if (bestSlot < 0) bestSlot = 0;

  const counts = Array<number>(n).fill(0);
  let cursor = bestSlot;
  for (let i = n; i > 0; i -= 1) {
    counts[i - 1] = Math.max(0, prevCount[i][cursor]);
    cursor = Math.max(0, prevSlots[i][cursor]);
  }

  const countFor = new Map<AptitudeKey, number>();
  active.forEach((need, index) => countFor.set(need.key, counts[index] ?? 0));

  const packedNeeds: PackedNeed[] = needs.map((need) => {
    if (need.plan.gap === 0) {
      return { ...need, sparksUsed: 0, starsBrought: 0, gradesGained: 0, inspireLeft: 0, split: [] };
    }
    const count = countFor.get(need.key) ?? 0;
    const applied = applyCount(need, count)!;
    return {
      ...need,
      sparksUsed: count,
      starsBrought: applied.starsUsed,
      gradesGained: gradesFromStars(applied.starsUsed),
      inspireLeft: applied.inspireLeft,
      split: starSplit(applied.starsUsed, count),
    };
  });

  const flat: { aptitude: AptitudeKey; label: string; stars: 1 | 2 | 3; needy: number }[] = [];
  for (const need of packedNeeds) {
    for (const star of need.split) {
      flat.push({
        aptitude: need.key,
        label: need.label,
        stars: star as 1 | 2 | 3,
        needy: need.inspireLeft > 0 ? 0 : 1,
      });
    }
  }
  flat.sort((a, b) => a.needy - b.needy || b.stars - a.stars || a.label.localeCompare(b.label));
  const sparks: PackedSpark[] = flat.map((spark, index) => ({
    aptitude: spark.aptitude,
    label: spark.label,
    stars: spark.stars,
    role: index < 2 ? "parent" : "grandparent",
  }));
  const legacies = assignLegacies(sparks);
  if (legacies[0].stars + legacies[1].stars > 18) throw new Error("A career is at most 18★");

  const fullSparks = active.reduce((sum, need) => sum + sparkCountForStars(need.plan.stars), 0);
  return {
    needs: packedNeeds,
    sparks,
    legacies,
    slotsUsed: sparks.length,
    starsBrought: packedNeeds.reduce((sum, need) => sum + need.starsBrought, 0),
    inspirationGrades: packedNeeds.reduce((sum, need) => sum + need.inspireLeft, 0),
    fitsFullBudget: fullSparks <= slots && packedNeeds.every((need) => need.inspireLeft === need.plan.inspire),
  };
}

export function procChance(stars: 1 | 2 | 3, role: "parent" | "grandparent", affinity: number): number {
  const base = PINK_PROC_BASE[stars] * (role === "grandparent" ? 0.5 : 1);
  const scaled = base * (1 + affinity / 100);
  return Math.min(1, Math.max(0, scaled));
}

export type ProcEstimate = {
  expected: number;
  probability: number;
  trials: number;
};

/** Two inspiration events per spark (Classic early April and Senior early April). */
export function estimateProcs(sparks: PackedSpark[], affinity: number, needed: number): ProcEstimate {
  const probs: number[] = [];
  for (const spark of sparks) {
    const p = procChance(spark.stars, spark.role, affinity);
    probs.push(p, p);
  }
  const expected = probs.reduce((sum, p) => sum + p, 0);
  if (needed <= 0) return { expected, probability: 1, trials: probs.length };
  let dp = [1];
  for (const p of probs) {
    const next = new Array<number>(dp.length + 1).fill(0);
    for (let k = 0; k < dp.length; k += 1) {
      next[k] += dp[k] * (1 - p);
      next[k + 1] += dp[k] * p;
    }
    dp = next;
  }
  let probability = 0;
  for (let k = needed; k < dp.length; k += 1) probability += dp[k];
  return { expected, probability, trials: probs.length };
}

export type CareerSparkReport = {
  career: number;
  pack: PackResult;
  procs: { key: AptitudeKey; label: string; needed: number; estimate: ProcEstimate }[];
};

export function reportCareer(
  uma: Uma,
  races: Trophy[],
  career: number,
  target: TargetGrade,
  affinity: number,
  style: StyleChoice,
): CareerSparkReport {
  const pack = packSparks(needsForRaces(uma, races, target, style));
  const procs = pack.needs
    .filter((need) => need.inspireLeft > 0)
    .map((need) => ({
      key: need.key,
      label: need.label,
      needed: need.inspireLeft,
      estimate: estimateProcs(
        pack.sparks.filter((spark) => spark.aptitude === need.key),
        affinity,
        need.inspireLeft,
      ),
    }));
  return { career, pack, procs };
}

export const ASSUMPTIONS: { title: string; body: string }[] = [
  {
    title: "Pink sparks raise aptitudes. Blue sparks do not.",
    body: "A veteran finishes a career with one pink spark (track, distance, or running style) and one blue spark (Speed, Stamina, Power, Guts, or Wit). Only pink sparks change Turf, Dirt, Sprint, Mile, Medium, Long, or a running style. Blue sparks add stats at career start: 1★ is +5, 2★ is +12, 3★ is +21, summed per stat across the lineage. This calculator does not spend blue sparks.",
  },
  {
    title: "Star thresholds at the initial inheritance",
    body: "Parents and grandparents contribute the stars of their pink sparks immediately, before the first turn. The total for one aptitude raises it by 1 grade at 1–3★, 2 grades at 4–6★, 3 grades at 7–9★, and 4 grades at 10–18★. One more grade always costs 3 additional stars after the first. The raise stops at A, and it stops after four grades even at 18★, so G can reach C and F can reach B, but neither can reach A before the career starts.",
  },
  {
    title: "Two legacies, three pink sparks each",
    body: "You borrow two legacies. Each legacy is one parent plus that parent’s two parents, and each of those three veterans has exactly one pink spark of 1–3★. A legacy is therefore at most 3 sparks and 9★, and a career is at most 6 sparks and 18★. A rank and B rank are two alternative goals for that same pair of legacies, not four legacies. The parent slot uses the parent proc rate. Each grandparent slot uses half of that. The panel fills those six slots for each goal. It minimizes grades still missing, then stars you have to farm, then slots used. If the full budget needs more than six sparks, one or more aptitudes are left short on purpose and the remainder is assigned to inspiration.",
  },
  {
    title: "Inspiration procs are probabilistic",
    body: "Inspiration fires twice: early April Classic and early April Senior. Each pink spark is rolled on its own at each event. Community-measured base rates for a parent are 1% / 3% / 5% for 1★ / 2★ / 3★. Grandparent pink sparks use half of that base. Affinity multiplies the chance by (1 + affinity ÷ 100), and the result is capped at 100%. Expected procs are the sum of those chances. The percentage beside them is the exact probability of getting at least as many procs as grades you still need, assuming independent rolls. A proc is counted as +1 grade. Some procs jump two grades because of a hidden value; that is not in the public rate tables, so these expectations are slightly conservative. Inspiration is also the only way to go from A to S, which this target does not ask for.",
  },
  {
    title: "What “sparks needed” assumes",
    body: "The counts are sparks you bring, not careers you must fail while rolling them. You can keep a veteran who already rolled the listed pink spark. Which aptitude a veteran rolls, and whether it is 1★, 2★, or 3★, is random and depends on her own grades; uma.guide measures 20% / 70% / 10% for 1★ / 2★ / 3★ when the spark is taken from an A or S aptitude. That roll is not multiplied into the total, because the plan starts once you have the sparks.",
  },
  {
    title: "One running style",
    body: "A race does not force a style. The plan raises a single style: the one that reaches the target in the fewest grades, using the outfit’s default style to break ties. Surface and distance are required for every race that uses them. A target of A or B is met by anything already at that grade or higher. No Global outfit in this dataset has a base S.",
  },
  {
    title: "Where the numbers come from",
    body: "Initial star thresholds: Umamusume Wiki (Game:Inspiration) and umareference.com “Raising Aptitude” (reviewed 26 Aug 2026, Global). The worked example there is Mayano Top Gun, Dirt E and Mile D: Mile to A is 7 stars and Dirt to A is 10, and both cannot be finished together because 4 + 3 sparks exceed the six slots. This dataset has those same Dirt E and Mile D grades on both of her Global outfits. Proc rates: uma.guide “Sparks & Inheritance” and umareference.com “Chance of Inheriting Sparks” (26 Aug 2026), both citing community measurements rather than a Cygames-published formula.",
  },
];
