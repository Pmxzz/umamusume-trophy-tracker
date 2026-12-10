import { describe, expect, it } from "vitest";
import { applyGrade } from "../src/lib/storage";
import type { Progress } from "../src/lib/types";

describe("applyGrade", () => {
  const start: Progress = {
    "1001": { "2001": true, "1018": true },
    "1002": { "1018": true },
  };

  it("marks every listed trophy won and leaves other characters and races alone", () => {
    const next = applyGrade(start, "1001", ["1017", "1018", "1099"], true);
    expect(next["1001"]).toEqual({ "2001": true, "1018": true, "1017": true, "1099": true });
    expect(next["1002"]).toEqual({ "1018": true });
    expect(start["1001"]).toEqual({ "2001": true, "1018": true });
  });

  it("locks every listed trophy without clearing a different grade", () => {
    const next = applyGrade(start, "1001", ["1018"], false);
    expect(next["1001"]).toEqual({ "2001": true });
    expect(next["1002"]).toEqual({ "1018": true });
  });
});
