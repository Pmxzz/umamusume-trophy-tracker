import { describe, expect, it } from "vitest";
import { characters, umas } from "../src/data";
import { migrateProgress, migrateSelection, trainingChoices } from "../src/lib/characters";
import { umaIcons } from "../src/sprites";

describe("characters", () => {
  it("collapses outfits into one row per character", () => {
    expect(characters.filter((character) => character.region === "global")).toHaveLength(74);
    expect(characters.filter((character) => character.region === "jp")).toHaveLength(61);
    expect(new Set(characters.map((character) => character.id)).size).toBe(characters.length);
    for (const character of characters) {
      expect(character.base.id.endsWith("01")).toBe(true);
      expect(umaIcons[character.base.id], character.name).toBeTruthy();
    }
  });

  it("offers a training outfit only when aptitudes differ", () => {
    const daiwa = characters.find((character) => character.name === "Daiwa Scarlet")!;
    const haru = characters.find((character) => character.name === "Haru Urara")!;
    const vodka = characters.find((character) => character.name === "Vodka")!;
    const fuji = characters.find((character) => character.name === "Fuji Kiseki")!;
    const special = characters.find((character) => character.name === "Special Week")!;
    expect(trainingChoices(daiwa, false).map((outfit) => outfit.outfit)).toEqual(["Peak Blue", "Nuit Étoilée de Scarlet"]);
    expect(trainingChoices(haru, false)).toHaveLength(2);
    expect(trainingChoices(vodka, false)).toHaveLength(2);
    expect(trainingChoices(special, true)).toEqual([]);
    expect(trainingChoices(fuji, false)).toEqual([]);
    expect(trainingChoices(fuji, true).some((outfit) => outfit.region === "jp")).toBe(true);
    expect(trainingChoices(daiwa, true).some((outfit) => outfit.id === "100903")).toBe(false);
  });

  it("unions outfit checklists onto the character", () => {
    const progress = migrateProgress(
      {
        "100101": { raceA: true },
        "100102": { raceB: true },
        "1001": { raceC: true },
        "105201": { raceD: true },
      },
      umas,
    );
    expect(progress["1001"]).toEqual({ raceA: true, raceB: true, raceC: true });
    expect(progress["1052"]).toEqual({ raceD: true });
    expect(progress["100101"]).toBeUndefined();
    expect(migrateSelection("100802", umas)).toEqual({ characterId: "1008", outfitId: "100802" });
    expect(migrateSelection("1008", umas)).toEqual({ characterId: "1008" });
  });
});
