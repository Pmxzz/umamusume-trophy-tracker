import highsLoader, { type Highs, type HighsSolution } from "highs";
import highsWasmBase64 from "virtual:highs-wasm";
import type { AptitudeKey, TargetGrade, Trophy, Uma, Year } from "./types";
import { MONTHS, halfLabel } from "./format";
import { chooseStyle, gapBetween, initialPlan, sparkCountForStars } from "./sparks";

const YEARS: Year[] = ["junior", "classic", "senior"];

export type PlannedRace = {
  trophyId: string;
  year: Year;
  career: number;
};

export type Plan = {
  races: PlannedRace[];
  runCount: number;
  status: "Optimal";
};

export type Pigeonhole = {
  bound: number;
  pureBound: number;
  combinedBound: number;
  year: Year;
  month: number;
  half: Trophy["half"];
  names: string[];
  proof: string;
};

let solverPromise: Promise<Highs> | null = null;
let wasmUrl: string | null = null;

/** Blob URL so the solver never fetches highs.wasm. file:// pages cannot fetch sibling files. */
function browserWasmUrl(): string {
  if (wasmUrl) return wasmUrl;
  const binary = atob(highsWasmBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  wasmUrl = URL.createObjectURL(new Blob([bytes], { type: "application/wasm" }));
  return wasmUrl;
}

export function preloadSolver(): Promise<Highs> {
  if (!solverPromise) {
    solverPromise =
      typeof window === "undefined"
        ? highsLoader()
        : highsLoader({ locateFile: () => browserWasmUrl() });
  }
  return solverPromise;
}

export function pigeonhole(trophies: Trophy[]): Pigeonhole {
  const piles = new Map<string, { year: Year; month: number; half: Trophy["half"]; names: string[] }>();
  for (const trophy of trophies) {
    if (trophy.years.length !== 1) continue;
    const year = trophy.years[0];
    const key = `${year}|${trophy.month}|${trophy.half}`;
    const pile = piles.get(key) ?? { year, month: trophy.month, half: trophy.half, names: [] };
    pile.names.push(trophy.name);
    piles.set(key, pile);
  }
  let pure = { year: "senior" as Year, month: 1, half: "early" as Trophy["half"], names: [] as string[] };
  for (const pile of piles.values()) {
    if (pile.names.length > pure.names.length) pure = pile;
  }

  type Mix = { classic: number; senior: number; both: number; junior: number };
  const mixes = new Map<string, Mix>();
  for (const trophy of trophies) {
    const key = `${trophy.month}|${trophy.half}`;
    const mix = mixes.get(key) ?? { classic: 0, senior: 0, both: 0, junior: 0 };
    const years = trophy.years.slice().sort().join("+");
    if (years === "junior") mix.junior += 1;
    else if (years === "classic") mix.classic += 1;
    else if (years === "senior") mix.senior += 1;
    else if (years === "classic+senior") mix.both += 1;
    mixes.set(key, mix);
  }
  let combinedBound = 0;
  for (const mix of mixes.values()) {
    const classicSenior = Math.max(mix.classic, mix.senior, Math.ceil((mix.classic + mix.senior + mix.both) / 2));
    combinedBound = Math.max(combinedBound, mix.junior, classicSenior);
  }
  const pureBound = pure.names.length;
  const bound = trophies.length === 0 ? 0 : Math.max(1, pureBound, combinedBound);
  const when = `${halfLabel(pure.half)} ${MONTHS[pure.month]} of ${pure.year[0].toUpperCase()}${pure.year.slice(1)} year`;
  const proof =
    trophies.length === 0
      ? "No graded races are left to schedule."
      : pureBound > 0 && pureBound === bound
        ? `${when} has ${pureBound} graded races that can only be run in that year: ${pure.names.join(", ")}. A career can enter one race per turn, so at least ${pureBound} careers are required.`
        : pureBound > 0
          ? `Slot capacity across the calendar requires at least ${bound} careers. The fullest year-locked turn is ${when} with ${pureBound} races: ${pure.names.join(", ")}.`
          : `Slot capacity across the calendar requires at least ${bound} careers. No single year-locked turn is fuller than the races that can move between years.`;
  return { bound, pureBound, combinedBound, year: pure.year, month: pure.month, half: pure.half, names: pure.names.slice(), proof };
}

/** Trophies the selected character has not unlocked. Won races are not scheduling targets. */
export function remainingTrophies(trophies: Trophy[], won: Record<string, true> | undefined): Trophy[] {
  if (!won) return trophies;
  return trophies.filter((trophy) => !won[trophy.id]);
}

type SolveKind = "cover" | "sparks";

function buildLp(trophies: Trophy[], uma: Uma | null, target: TargetGrade, runCount: number, kind: SolveKind): string {
  const style = uma ? chooseStyle(uma, target) : null;
  const styleSparks = style ? sparkCountForStars(style.plan.stars) : 0;
  const costKeys: AptitudeKey[] = ["turf", "dirt", "sprint", "mile", "medium", "long"];
  const costs = new Map<AptitudeKey, { stars: number; inspire: number; sparks: number }>();
  if (uma && uma.aptitudes && kind === "sparks") {
    for (const key of costKeys) {
      const plan = initialPlan(gapBetween(uma.aptitudes[key], target));
      if (plan.gap > 0) {
        costs.set(key, { stars: plan.stars, inspire: plan.inspire, sparks: sparkCountForStars(plan.stars) });
      }
    }
  }

  const xNames: string[] = [];
  const xOf = (ri: number, yi: number, k: number) => `x_${ri}_${yi}_${k}`;
  for (let ri = 0; ri < trophies.length; ri += 1) {
    for (const year of trophies[ri].years) {
      const yi = YEARS.indexOf(year);
      for (let k = 0; k < runCount; k += 1) xNames.push(xOf(ri, yi, k));
    }
  }

  const lines: string[] = ["Minimize"];
  if (kind === "cover") {
    lines.push(` obj: ${xNames[0]}`);
  } else {
    const terms: string[] = [];
    for (let k = 0; k < runCount; k += 1) terms.push(`1000000 o_${k}`);
    for (let k = 0; k < runCount; k += 1) {
      for (const [key, cost] of costs) {
        const weight = cost.inspire * 1000 + cost.stars;
        if (weight > 0) terms.push(`${weight} z_${k}_${key}`);
      }
    }
    lines.push(` obj: ${terms.join(" + ")}`);
  }
  lines.push("Subject To");

  trophies.forEach((trophy, ri) => {
    const terms: string[] = [];
    for (const year of trophy.years) {
      const yi = YEARS.indexOf(year);
      for (let k = 0; k < runCount; k += 1) terms.push(xOf(ri, yi, k));
    }
    lines.push(` cov_${ri}: ${terms.join(" + ")} = 1`);
  });

  const slots = new Map<string, string[]>();
  trophies.forEach((trophy, ri) => {
    for (const year of trophy.years) {
      const yi = YEARS.indexOf(year);
      for (let k = 0; k < runCount; k += 1) {
        const key = `${k}|${yi}|${trophy.month}|${trophy.half}`;
        const list = slots.get(key) ?? [];
        list.push(xOf(ri, yi, k));
        slots.set(key, list);
      }
    }
  });
  let slotId = 0;
  for (const terms of slots.values()) {
    if (terms.length < 2) continue;
    lines.push(` sl_${slotId}: ${terms.join(" + ")} <= 1`);
    slotId += 1;
  }

  if (kind === "sparks") {
    for (let k = 0; k < runCount; k += 1) {
      const negative: string[] = [];
      for (const [key, cost] of costs) {
        if (cost.sparks > 0) negative.push(`${cost.sparks} z_${k}_${key}`);
      }
      const rhs = styleSparks - 6;
      const expr = negative.length ? `o_${k} - ${negative.join(" - ")}` : `o_${k}`;
      lines.push(` ov_${k}: ${expr} >= ${rhs}`);
    }
    trophies.forEach((trophy, ri) => {
      const required = [trophy.surface, trophy.distanceCategory] as AptitudeKey[];
      for (const key of required) {
        if (!costs.has(key)) continue;
        for (let k = 0; k < runCount; k += 1) {
          const xs = trophy.years.map((year) => xOf(ri, YEARS.indexOf(year), k));
          lines.push(` lk_${ri}_${k}_${key}: z_${k}_${key} - ${xs.join(" - ")} >= 0`);
        }
      }
    });
  }

  lines.push("Bounds");
  if (kind === "sparks") {
    for (let k = 0; k < runCount; k += 1) lines.push(` 0 <= o_${k} <= 20`);
  }
  lines.push("Binary");
  lines.push(...xNames);
  if (kind === "sparks") {
    for (let k = 0; k < runCount; k += 1) {
      for (const key of costs.keys()) lines.push(`z_${k}_${key}`);
    }
  }
  lines.push("End");
  return lines.join("\n");
}

function readPlan(solution: HighsSolution, trophies: Trophy[], runCount: number): Plan {
  if (solution.Status !== "Optimal") {
    throw new Error(`Solver status: ${solution.Status}`);
  }
  const races: PlannedRace[] = [];
  const columns = solution.Columns;
  trophies.forEach((trophy, ri) => {
    for (const year of trophy.years) {
      const yi = YEARS.indexOf(year);
      for (let k = 0; k < runCount; k += 1) {
        const column = columns[`x_${ri}_${yi}_${k}`];
        if (column && "Primal" in column && column.Primal > 0.5) {
          races.push({ trophyId: trophy.id, year, career: k });
        }
      }
    }
  });
  if (races.length !== trophies.length) {
    throw new Error(`Solver returned ${races.length} assignments for ${trophies.length} trophies`);
  }
  const used = new Set(races.map((race) => race.career));
  return { races, runCount: used.size, status: "Optimal" };
}

async function solveLp(lp: string): Promise<HighsSolution> {
  const highs = await preloadSolver();
  return highs.solve(lp, { presolve: "on", mip_rel_gap: 0, mip_abs_gap: 0, time_limit: 30 });
}

export async function solveCover(trophies: Trophy[]): Promise<{ plan: Plan; hole: Pigeonhole }> {
  const hole = pigeonhole(trophies);
  for (let runs = hole.bound; runs <= hole.bound + 3; runs += 1) {
    const solution = await solveLp(buildLp(trophies, null, "A", runs, "cover"));
    if (solution.Status === "Optimal") {
      const plan = readPlan(solution, trophies, runs);
      return { plan, hole };
    }
    if (solution.Status !== "Infeasible") {
      throw new Error(`Cover solver status: ${solution.Status}`);
    }
  }
  throw new Error("No feasible career cover found");
}

export async function solveForUma(trophies: Trophy[], uma: Uma, target: TargetGrade, runCount: number): Promise<Plan> {
  const solution = await solveLp(buildLp(trophies, uma, target, runCount, "sparks"));
  if (solution.Status !== "Optimal") throw new Error(`Spark planner status: ${solution.Status}`);
  return readPlan(solution, trophies, runCount);
}

export function assertFeasible(trophies: Trophy[], plan: Plan): void {
  const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
  if (plan.races.length !== trophies.length) throw new Error("coverage");
  const seen = new Set<string>();
  const turns = new Map<number, Set<string>>();
  for (const race of plan.races) {
    if (seen.has(race.trophyId)) throw new Error(`duplicate ${race.trophyId}`);
    seen.add(race.trophyId);
    const trophy = byId.get(race.trophyId);
    if (!trophy) throw new Error(`unknown ${race.trophyId}`);
    if (!trophy.years.includes(race.year)) throw new Error(`${trophy.name} cannot run in ${race.year}`);
    const turn = `${race.year}|${trophy.month}|${trophy.half}`;
    const used = turns.get(race.career) ?? new Set<string>();
    if (used.has(turn)) throw new Error(`conflict on career ${race.career} ${turn}`);
    used.add(turn);
    turns.set(race.career, used);
  }
}
