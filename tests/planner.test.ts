import { describe, expect, it } from "vitest";
import { trophies, umas } from "../src/data";
import { assertFeasible, greedyCover, pigeonhole, remainingTrophies, solveCover, solveForUma } from "../src/lib/planner";
import { chooseStyle, reportCareer } from "../src/lib/sparks";

describe("minimum careers", () => {
  it("proves six careers and builds a spark-aware plan", async () => {
    const hole = pigeonhole(trophies);
    expect(hole.pureBound).toBe(6);
    expect(hole.combinedBound).toBe(6);
    expect(hole.bound).toBe(6);
    expect(hole.names).toHaveLength(6);
    expect(hole.year).toBe("senior");
    expect(hole.month).toBe(2);
    expect(hole.half).toBe("late");

    const cover = await solveCover(trophies);
    expect(cover.engine).toBe("highs");
    expect(cover.plan.status).toBe("Optimal");
    expect(cover.plan.runCount).toBe(6);
    assertFeasible(trophies, cover.plan);

    const haru = umas.find((uma) => uma.id === "105201")!;
    const optimized = await solveForUma(trophies, haru, "A", cover.plan.runCount);
    expect(optimized.runCount).toBe(6);
    assertFeasible(trophies, optimized);

    const byId = new Map(trophies.map((trophy) => [trophy.id, trophy]));
    const style = chooseStyle(haru, "A");
    const burden = (races: typeof optimized.races) => {
      const groups = new Map<number, typeof trophies>();
      for (const race of races) {
        const list = groups.get(race.career) ?? [];
        list.push(byId.get(race.trophyId)!);
        groups.set(race.career, list);
      }
      let inspire = 0;
      for (const [career, list] of groups) inspire += reportCareer(haru, list, career, "A", 100, style).pack.inspirationGrades;
      return inspire;
    };
    expect(burden(optimized.races)).toBeLessThanOrEqual(burden(cover.plan.races));
  });

  it("drops below six careers once every six-race senior turn is already won", async () => {
    const yearLocked = (month: number) =>
      trophies.filter(
        (trophy) => trophy.years.length === 1 && trophy.years[0] === "senior" && trophy.month === month && trophy.half === "late",
      );
    const february = yearLocked(2);
    const march = yearLocked(3);
    expect(february).toHaveLength(6);
    expect(march).toHaveLength(6);
    const februaryOnly = pigeonhole(remainingTrophies(trophies, Object.fromEntries(february.map((trophy) => [trophy.id, true as const]))));
    expect(februaryOnly.bound).toBe(6);
    expect(februaryOnly.month).toBe(3);

    const won = Object.fromEntries([...february, ...march].map((trophy) => [trophy.id, true as const]));
    const remaining = remainingTrophies(trophies, won);
    const hole = pigeonhole(remaining);
    expect(hole.bound).toBe(5);
    const cover = await solveCover(remaining);
    expect(cover.engine).toBe("highs");
    expect(cover.plan.runCount).toBe(5);
    assertFeasible(remaining, cover.plan);
  });

  it("packs a feasible fallback schedule without the WASM solver", () => {
    const plan = greedyCover(trophies, 6);
    expect(plan.runCount).toBeGreaterThanOrEqual(6);
    assertFeasible(trophies, plan);
  });
});
