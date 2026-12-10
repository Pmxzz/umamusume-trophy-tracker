import type { ShelfDensity } from "./types";

export const SHELF_DENSITY: Record<ShelfDensity, { sprite: number; label: number; gap: number; bar: number; pad: number }> = {
  room: { sprite: 112, label: 14, gap: 10, bar: 8, pad: 8 },
  medium: { sprite: 64, label: 11, gap: 6, bar: 6, pad: 4 },
  compact: { sprite: 42, label: 11, gap: 3, bar: 4, pad: 2 },
};

/**
 * Pick a column count and sprite size for the shelf viewport.
 * Callers must pass the grade counts of the shelf before a text search.
 * A shorter visible list must not be passed in, or a one-race search collapses the art.
 */
export function fitShelf(groups: number[], width: number, height: number, density: ShelfDensity): { cols: number; sprite: number } {
  const spec = SHELF_DENSITY[density];
  const counts = groups.filter((count) => count > 0);
  if (width < 80 || height < 80 || counts.length === 0) return { cols: 3, sprite: spec.sprite };
  const total = counts.reduce((sum, count) => sum + count, 0);
  const labelBlock = density === "compact" ? 0 : spec.label + 4;
  const extra = spec.bar + spec.pad * 2 + spec.gap + labelBlock;
  const heading = counts.length * (density === "compact" ? 16 : 22);
  let best = { cols: 3, sprite: -1 };
  for (let cols = 3; cols <= Math.max(3, total); cols += 1) {
    const rows = counts.reduce((sum, count) => sum + Math.ceil(count / cols), 0);
    const byWidth = width / cols - 8;
    const byHeight = (height - heading) / Math.max(1, rows) - extra;
    const sprite = Math.floor(Math.min(spec.sprite, byWidth, byHeight));
    if (sprite > best.sprite) best = { cols, sprite };
    if (sprite >= spec.sprite) return { cols, sprite: spec.sprite };
  }
  return { cols: best.cols, sprite: Math.max(16, best.sprite) };
}
