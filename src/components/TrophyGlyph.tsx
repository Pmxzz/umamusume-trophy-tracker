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
  if (!src) return <TrophyGlyph grade={grade} locked={locked} />;
  return (
    <img
      className={`trophy-art trophy-art-${variant} ${locked ? "is-locked" : "is-open"}`}
      src={src}
      alt=""
      draggable={false}
    />
  );
}

export function TrophyGlyph({ grade, locked }: { grade: RaceGrade; locked: boolean }) {
  return (
    <svg className={`glyph ${locked ? "is-locked" : "is-open"} grade-${grade}`} viewBox="0 0 64 64" aria-hidden="true">
      <path className="glyph-cup" d="M18 14h28l-2 16c-1 8-6 14-12 16-6-2-11-8-12-16L18 14z" />
      <path className="glyph-handle" d="M18 16c-8 1-10 8-8 14 2 4 7 5 10 2" />
      <path className="glyph-handle" d="M46 16c8 1 10 8 8 14-2 4-7 5-10 2" />
      <path className="glyph-stem" d="M29 46h6l2 6H27l2-6z" />
      <path className="glyph-base" d="M22 54h20v4H22z" />
      <path className="glyph-shine" d="M28 18h4l-1 12h-2z" />
    </svg>
  );
}
