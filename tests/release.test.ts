import { describe, expect, it } from "vitest";
import { characters } from "../src/data";
import { trainingChoices, type Character } from "../src/lib/characters";
import { japanServerPhrase, outfitServerPhrase, playsOnGlobal } from "../src/lib/release";
import type { Aptitudes, Uma } from "../src/lib/types";

const grades = {
  turf: "A",
  dirt: "G",
  sprint: "G",
  mile: "A",
  medium: "A",
  long: "B",
  front: "G",
  pace: "A",
  late: "A",
  end: "G",
} as const satisfies Aptitudes;

function outfit(id: string, turf: Aptitudes["turf"]): Uma {
  return {
    id,
    characterId: "1",
    name: "Test",
    outfit: id,
    rarity: 3,
    globalSince: null,
    region: "jp",
    strategy: "pace",
    strategyLabel: "Pace Chaser",
    aptitudesKnown: true,
    aptitudes: { ...grades, turf },
  };
}

describe("global release dates", () => {
  const ruby = characters.find((character) => character.name === "Daiichi Ruby")!;
  const kris = characters.find((character) => character.name === "Symboli Kris S")!;
  const laurel = characters.find((character) => character.name === "Sakura Laurel")!;
  const universe = characters.find((character) => character.name === "Neo Universe")!;
  const miracle = characters.find((character) => character.name === "Hishi Miracle")!;

  it("keeps the jp region and dates every Japan server character", () => {
    const japan = characters.filter((character) => character.region === "jp");
    expect(japan).toHaveLength(61);
    expect(japan.filter((character) => character.globalRelease?.status === "confirmed")).toHaveLength(2);
    expect(japan.filter((character) => character.globalRelease?.status === "estimated")).toHaveLength(59);
    expect(japan.every((character) => character.globalRelease?.date)).toBe(true);
  });

  it("uses announced and estimated wording, then treats the character as Global on the date", () => {
    expect(japanServerPhrase(ruby, "2026-12-13")).toBe("Japan server, Global 2026-12-14");
    expect(japanServerPhrase(kris, "2026-12-19")).toBe("Japan server, Global 2026-12-20");
    expect(japanServerPhrase(laurel, "2026-12-12")).toBe("Japan server, Global est. 2027-01-05");
    expect(playsOnGlobal(ruby, "2026-12-13")).toBe(false);
    expect(playsOnGlobal(ruby, "2026-12-14")).toBe(true);
    expect(japanServerPhrase(ruby, "2026-12-14")).toBeNull();
    expect([ruby, kris, laurel, universe, miracle].map((character) => character.globalRelease?.date)).toEqual([
      "2026-12-14",
      "2026-12-20",
      "2027-01-05",
      "2027-01-11",
      "2027-01-25",
    ]);
  });

  it("unlocks a Japan server character's outfits on the release date without the toggle", () => {
    const character: Character = {
      id: "1",
      name: "Test",
      region: "jp",
      globalRelease: { date: "2027-01-15", status: "estimated" },
      base: outfit("01", "A"),
      outfits: [outfit("01", "A"), outfit("02", "B")],
    };
    expect(trainingChoices(character, false, "2027-01-14")).toEqual([]);
    expect(trainingChoices(character, false, "2027-01-15").map((item) => item.id)).toEqual(["01", "02"]);
    expect(japanServerPhrase(character, "2027-01-14")).toBe("Japan server, Global est. 2027-01-15");
    expect(outfitServerPhrase({ region: "jp" }, { region: "global" }, "2026-12-12")).toBe("Japan server");
  });
});
