import { describe, expect, it } from "vitest";
import { trophyMatches } from "../src/lib/format";
import type { Trophy } from "../src/lib/types";

const race = {
  id: "1",
  name: "Tenno Sho (Spring)",
  short: "Tenno Sho (Spr)",
  grade: "G1",
  surface: "turf",
  distance: 3200,
  distanceCategory: "long",
  track: "Kyoto",
  direction: "right",
  course: "outer",
  month: 4,
  half: "late",
  years: ["senior"],
  fillyOnly: false,
  fansToEnter: 0,
  fansForWin: 0,
  roomOrder: 0,
} satisfies Trophy;

describe("trophy search", () => {
  it("matches race name, short name, and racecourse, case-insensitive", () => {
    expect(trophyMatches(race, "tenno")).toBe(true);
    expect(trophyMatches(race, "SPR")).toBe(true);
    expect(trophyMatches(race, "kyoto")).toBe(true);
    expect(trophyMatches(race, "hanshin")).toBe(false);
    expect(trophyMatches(race, "  ")).toBe(true);
  });

  it("matches a Japanese name when the data has one", () => {
    const withJa = { ...race, nameJa: "天皇賞（春）" };
    expect(trophyMatches(withJa, "天皇賞")).toBe(true);
    expect(trophyMatches(race, "天皇賞")).toBe(false);
  });
});