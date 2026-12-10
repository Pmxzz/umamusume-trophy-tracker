import { describe, expect, it } from "vitest";
import { trophies, umas } from "../src/data";
import {
  chooseStyle,
  estimateProcs,
  gapBetween,
  gradesFromStars,
  initialPlan,
  assignLegacies,
  packSparks,
  procChance,
  sparkCountForStars,
  starSplit,
  type AptNeed,
} from "../src/lib/sparks";
import type { AptitudeKey, Grade } from "../src/lib/types";

function need(key: AptitudeKey, current: Grade, target: "A" | "B"): AptNeed {
  const gap = gapBetween(current, target);
  return {
    key,
    label: key,
    kind: key === "turf" || key === "dirt" ? "surface" : key === "front" || key === "pace" || key === "late" || key === "end" ? "style" : "distance",
    current,
    plan: initialPlan(gap),
  };
}

describe("inheritance thresholds", () => {
  it("matches the published star table", () => {
    expect(gradesFromStars(0)).toBe(0);
    expect(gradesFromStars(1)).toBe(1);
    expect(gradesFromStars(3)).toBe(1);
    expect(gradesFromStars(4)).toBe(2);
    expect(gradesFromStars(6)).toBe(2);
    expect(gradesFromStars(7)).toBe(3);
    expect(gradesFromStars(9)).toBe(3);
    expect(gradesFromStars(10)).toBe(4);
    expect(gradesFromStars(18)).toBe(4);
    expect(initialPlan(6)).toEqual({ gap: 6, initialGrades: 4, stars: 10, inspire: 2 });
    expect(initialPlan(4)).toEqual({ gap: 4, initialGrades: 4, stars: 10, inspire: 0 });
    expect(initialPlan(3)).toEqual({ gap: 3, initialGrades: 3, stars: 7, inspire: 0 });
    expect(initialPlan(1)).toEqual({ gap: 1, initialGrades: 1, stars: 1, inspire: 0 });
    expect(sparkCountForStars(10)).toBe(4);
    expect(sparkCountForStars(7)).toBe(3);
    expect(starSplit(10, 4)).toEqual([3, 3, 3, 1]);
    expect(starSplit(7, 3)).toEqual([3, 3, 1]);
  });

  it("reproduces the Mayano Top Gun example", () => {
    const mayano = umas.filter((uma) => uma.name === "Mayano Top Gun");
    expect(mayano.length).toBeGreaterThan(0);
    for (const uma of mayano) {
      expect(uma.aptitudes?.dirt).toBe("E");
      expect(uma.aptitudes?.mile).toBe("D");
    }
    const dirt = need("dirt", "E", "A");
    const mile = need("mile", "D", "A");
    expect(dirt.plan.stars).toBe(10);
    expect(mile.plan.stars).toBe(7);
    const pack = packSparks([dirt, mile]);
    expect(pack.slotsUsed).toBeLessThanOrEqual(6);
    expect(pack.inspirationGrades).toBe(1);
    expect(pack.fitsFullBudget).toBe(false);
    expect(pack.starsBrought).toBe(16);
    expect(pack.legacies[0].stars + pack.legacies[1].stars).toBe(16);
    for (const legacy of pack.legacies) expect(legacy.stars).toBeLessThanOrEqual(9);
  });

  it("fits a budget that sums to six sparks", () => {
    const pack = packSparks([need("dirt", "G", "A"), need("mile", "C", "A")]);
    expect(pack.fitsFullBudget).toBe(true);
    expect(pack.inspirationGrades).toBe(2);
    expect(pack.slotsUsed).toBe(6);
  });
});

describe("legacies", () => {
  it("keeps each legacy to 3 slots and 9★", () => {
    const pack = packSparks([need("dirt", "G", "A"), need("mile", "D", "A"), need("medium", "E", "A")]);
    expect(pack.sparks.length).toBeLessThanOrEqual(6);
    expect(pack.starsBrought).toBeLessThanOrEqual(18);
    expect(pack.legacies).toEqual(assignLegacies(pack.sparks));
    for (const legacy of pack.legacies) {
      expect(legacy.slots.map((slot) => slot.role)).toEqual(["parent", "grandparent", "grandparent"]);
      expect(legacy.sparks).toBeLessThanOrEqual(3);
      expect(legacy.stars).toBeLessThanOrEqual(9);
      expect(legacy.slots.reduce((sum, slot) => sum + (slot.spark?.stars ?? 0), 0)).toBe(legacy.stars);
    }
    const parents = pack.sparks.filter((spark) => spark.role === "parent");
    expect(parents.length).toBeLessThanOrEqual(2);
    expect(pack.legacies[0].stars + pack.legacies[1].stars).toBe(pack.starsBrought);
  });
});

describe("proc rates", () => {
  it("uses parent and grandparent formulas", () => {
    expect(procChance(3, "parent", 0)).toBeCloseTo(0.05);
    expect(procChance(3, "grandparent", 0)).toBeCloseTo(0.025);
    expect(procChance(3, "parent", 100)).toBeCloseTo(0.1);
    const one = estimateProcs([{ aptitude: "mile", label: "Mile", stars: 3, role: "parent" }], 0, 1);
    expect(one.expected).toBeCloseTo(0.1);
    expect(one.probability).toBeCloseTo(1 - 0.95 ** 2);
    expect(one.trials).toBe(2);
  });
});

describe("style choice", () => {
  it("keeps an aptitude that already meets the target", () => {
    const uma = umas.find((item) => item.id === "105201")!;
    const choice = chooseStyle(uma, "A");
    expect(choice.key).toBe("late");
    expect(choice.plan.gap).toBe(0);
  });
});

describe("trophy census", () => {
  it("has every graded race from the screenshots once", () => {
    expect(trophies).toHaveLength(152);
    expect(trophies.filter((trophy) => trophy.grade === "G1")).toHaveLength(34);
    expect(trophies.filter((trophy) => trophy.grade === "G2")).toHaveLength(42);
    expect(trophies.filter((trophy) => trophy.grade === "G3")).toHaveLength(76);
    expect(new Set(trophies.map((trophy) => trophy.id)).size).toBe(152);
    expect(new Set(trophies.map((trophy) => trophy.roomOrder))).toEqual(new Set(trophies.map((_, index) => index)));
    const classics = ["Oka Sho", "Satsuki Sho", "NHK Mile Cup", "Japanese Oaks", "Tokyo Yushun (Japanese Derby)", "Shuka Sho", "Kikuka Sho", "Japan Dirt Derby"];
    for (const name of classics) {
      const trophy = trophies.find((item) => item.name === name);
      expect(trophy?.years).toEqual(["classic"]);
      expect(trophy?.grade).toBe("G1");
    }
  });
});
