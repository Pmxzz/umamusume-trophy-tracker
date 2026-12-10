import { describe, expect, it } from "vitest";
import { trophies } from "../src/data";
import { byDispOrder, DISP_ORDER } from "../src/lib/disp-order";
import { fitSearchShelf, fitShelf } from "../src/lib/shelf";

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
  const rooms = [
    { width: 1236, height: 447 },
    { width: 1876, height: 727 },
  ];

  it("grows a search up to the Room sprite and never below the full shelf", () => {
    for (const room of rooms) {
      const baseline = fitShelf(full, room.width, room.height, "room");
      const kyoto = fitSearchShelf([5, 7, 11], room.width, room.height, "room", baseline);
      const derby = fitSearchShelf([2, 1], room.width, room.height, "room", baseline);
      const single = fitSearchShelf([1], room.width, room.height, "room", baseline);
      expect(baseline.sprite).toBeLessThan(112);
      expect(kyoto.sprite).toBe(112);
      expect(derby.sprite).toBe(112);
      expect(single.sprite).toBe(112);
      expect(kyoto.sprite).toBeGreaterThan(baseline.sprite);
      expect(kyoto.cols).toBeGreaterThanOrEqual(6);
      expect(kyoto.cols).toBeLessThanOrEqual(8);
      expect(derby.cols).toBe(2);
      expect(single.cols).toBe(1);
      expect((room.width - 10 * (kyoto.cols - 1)) / kyoto.cols).toBeGreaterThan(170);
    }
  });
});
