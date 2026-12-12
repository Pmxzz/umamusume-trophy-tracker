import { describe, expect, it } from "vitest";
import { applyTrophyData, parseTrophyData } from "../src/lib/trophy-data";
import type { Progress } from "../src/lib/types";

const trophies = new Set(["1001", "1012", "2001"]);
const characters = new Set(["1001", "1013", "1024"]);

function dump(entries: unknown[]): string {
  return JSON.stringify(entries);
}

describe("parseTrophyData", () => {
  it("reads wins from every race instance on a trophy", () => {
    const entries = parseTrophyData(
      dump([
        {
          trophy_id: 1012,
          create_time: "0000-00-00 00:00:00",
          race_instance_info_array: [
            { race_instance_id: 101201, trophy_chara_info_array: [{ chara_id: 1001, win_count: 2 }] },
            { race_instance_id: 102501, trophy_chara_info_array: [{ chara_id: 1013, win_count: 1 }] },
          ],
        },
      ]),
    );
    expect(entries).toEqual([
      {
        trophyId: 1012,
        wins: [
          { characterId: 1001, winCount: 2 },
          { characterId: 1013, winCount: 1 },
        ],
      },
    ]);
  });

  it("rejects files that are not an umadump trophy list", () => {
    expect(() => parseTrophyData("")).toThrow(/empty/);
    expect(() => parseTrophyData("{")).toThrow(/not valid JSON/);
    expect(() => parseTrophyData('{"version":1,"progress":{}}')).toThrow(/tracker backup/);
    expect(() => parseTrophyData('{"trophy_id":1001}')).toThrow(/list of trophies/);
    expect(() => parseTrophyData("[1]")).toThrow(/Entry 1 is not a trophy object/);
    expect(() => parseTrophyData("[{}]")).toThrow(/Entry 1 has no trophy_id/);
    expect(() => parseTrophyData('[{"trophy_id":"1001"}]')).toThrow(/trophy_id should be a whole number/);
    expect(() => parseTrophyData('[{"trophy_id":1001}]')).toThrow(/no race_instance_info_array/);
    expect(() =>
      parseTrophyData('[{"trophy_id":1001,"race_instance_info_array":[{"trophy_chara_info_array":[]}]}]'),
    ).toThrow(/race_instance_id/);
    expect(() =>
      parseTrophyData(
        '[{"trophy_id":1001,"race_instance_info_array":[{"race_instance_id":100101,"trophy_chara_info_array":[{"chara_id":1001}]}]}]',
      ),
    ).toThrow(/win_count/);
  });
});

describe("applyTrophyData", () => {
  const start: Progress = {
    "1001": { "1001": true, "2001": true },
    "1024": { "2001": true },
  };

  const file = parseTrophyData(
    dump([
      {
        trophy_id: 1001,
        race_instance_info_array: [
          {
            race_instance_id: 100101,
            trophy_chara_info_array: [
              { chara_id: 1001, win_count: 4 },
              { chara_id: 1001, win_count: 1 },
              { chara_id: 9999, win_count: 2 },
              { chara_id: 1024, win_count: 0 },
            ],
          },
        ],
      },
      {
        trophy_id: 1012,
        race_instance_info_array: [
          { race_instance_id: 101201, trophy_chara_info_array: [{ chara_id: 1013, win_count: 1 }] },
          { race_instance_id: 102501, trophy_chara_info_array: [{ chara_id: 1013, win_count: 3 }] },
        ],
      },
      {
        trophy_id: 9001,
        race_instance_info_array: [
          { race_instance_id: 910201, trophy_chara_info_array: [{ chara_id: 1001, win_count: 1 }] },
        ],
      },
      {
        trophy_id: 9001,
        race_instance_info_array: [
          { race_instance_id: 910202, trophy_chara_info_array: [{ chara_id: 1001, win_count: 1 }] },
        ],
      },
    ]),
  );

  it("merges wins and leaves manual progress in place", () => {
    const result = applyTrophyData(start, file, "merge", trophies, characters);
    expect(result.progress["1001"]).toEqual({ "1001": true, "2001": true });
    expect(result.progress["1013"]).toEqual({ "1012": true });
    expect(result.progress["1024"]).toEqual({ "2001": true });
    expect(result.progress["9999"]).toBeUndefined();
    expect(result.summary).toEqual({
      marked: 1,
      already: 1,
      matchedTrophies: 2,
      unmatchedTrophyIds: ["9001"],
      unknownCharacterIds: ["9999"],
    });
    expect(start["1001"]).toEqual({ "1001": true, "2001": true });
  });

  it("replaces checklists with the file and still reports the overlap", () => {
    const result = applyTrophyData(start, file, "replace", trophies, characters);
    expect(result.progress).toEqual({
      "1001": { "1001": true },
      "1013": { "1012": true },
    });
    expect(result.summary.marked).toBe(1);
    expect(result.summary.already).toBe(1);
  });
});
