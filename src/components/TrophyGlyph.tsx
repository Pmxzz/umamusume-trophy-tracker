import type { RaceGrade } from "../lib/types";
import { trophySprites } from "../sprites";

export function TrophyArt({
  id,
  grade,
  locked,
  variant,
}: {
  id: string;
  grade: RaceGrade;
  locked: boolean;
  variant: "shelf" | "grid" | "detail" | "cal";
}) {
  const src = trophySprites[id];
  if (!src) return null;
  return (
    <img
      className={`trophy-art trophy-art-${variant} grade-${grade} ${locked ? "is-locked" : "is-open"}`}
      src={src}
      alt=""
      draggable={false}
    />
  );
}
