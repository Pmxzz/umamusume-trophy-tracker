import { describe, expect, it } from "vitest";
import { trophies, umas } from "../src/data";
import { assertFeasible, pigeonhole, solveCover, solveForUma } from "../src/lib/planner";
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
});
