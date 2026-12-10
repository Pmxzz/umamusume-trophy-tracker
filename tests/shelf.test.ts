import { describe, expect, it } from "vitest";
import { trophies } from "../src/data";
import { byDispOrder, DISP_ORDER } from "../src/lib/disp-order";
import { fitShelf } from "../src/lib/shelf";

const G2_ROWS = [
  ["Nikkei Shinshun Hai", "Tokai S.", "American JCC"],
  ["Kyoto Kinen", "Nakayama Kinen", "Tulip Sho"],
  ["Yayoi Sho", "Kinko Sho", "Fillies' Revue"],
  ["Hanshin Daishoten", "Spring S.", "Nikkei Sho"],
  ["Hanshin Uma S.", "New Zealand T.", "Milers C."],
];

describe("in-game shelf order", () => {
  it("covers every trophy id exactly once", () => {
    const ids = trophies.map((trophy) => trophy.id);
    expect(Object.keys(DISP_ORDER).sort()).toEqual([...ids].sort());
  });

  it("keeps 3018 and 3058 in the G2 row, ordered by disp_order", () => {
    const g2 = trophies.filter((trophy) => trophy.grade === "G2").slice().sort(byDispOrder);
    expect(g2.map((trophy) => trophy.id)).toContain("3018");
    expect(g2.map((trophy) => trophy.id)).toContain("3058");
    const tulip = g2.findIndex((trophy) => trophy.id === "3018");
    expect(g2[tulip - 1]?.id).toBe("2005");
    expect(g2[tulip + 1]?.id).toBe("2006");
    const fuji = g2.findIndex((trophy) => trophy.id === "3058");
    expect(g2[fuji - 1]?.id).toBe("2028");
    expect(g2[fuji + 1]?.id).toBe("2029");
  });

  it("reproduces the in-game G2 room at 3 per row", () => {
    const g2 = trophies.filter((trophy) => trophy.grade === "G2").slice().sort(byDispOrder);
    const rows = G2_ROWS.map((_, index) => g2.slice(index * 3, index * 3 + 3).map((trophy) => trophy.short));
    expect(rows).toEqual(G2_ROWS);
  });
});

describe("auto-fit", () => {
  const full = [34, 42, 76];

  it("keeps the full-shelf size when the visible list shrinks", () => {
    for (const width of [1280, 1920]) {
      const room = fitShelf(full, width, 640, "room");
      const kyoto = fitShelf([5, 7, 11], width, 640, "room");
      const derby = fitShelf([2], width, 640, "room");
      const single = fitShelf([1], width, 640, "room");
      expect(single.sprite).toBeGreaterThanOrEqual(room.sprite);
      expect(derby.sprite).toBeGreaterThanOrEqual(room.sprite);
      expect(kyoto.sprite).toBeGreaterThanOrEqual(room.sprite);
      expect(single.sprite).toBeGreaterThan(16);
    }
  });
});
