import type { ShelfDensity } from "./types";

export const SHELF_DENSITY: Record<ShelfDensity, { sprite: number; label: number; gap: number; bar: number; pad: number }> = {
  room: { sprite: 112, label: 14, gap: 10, bar: 8, pad: 8 },
  medium: { sprite: 64, label: 11, gap: 6, bar: 6, pad: 4 },
  compact: { sprite: 42, label: 11, gap: 3, bar: 4, pad: 2 },
};

/**
 * Column count and sprite size that fit every grade group in the viewport.
 * Used for the unfiltered shelf. A text search uses fitSearchShelf instead.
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

/**
 * Lay out a search result. Trophies grow to fill the shelf, up to the sprite
 * size used with Auto-fit off (Room is 112px, about 6–8 per row). They never
 * shrink below the unfiltered auto-fit size. Column count follows the widest
 * visible grade, so one to three results stay large enough for full names.
 */
export function fitSearchShelf(
  groups: number[],
  width: number,
  height: number,
  density: ShelfDensity,
  floor: { cols: number; sprite: number },
): { cols: number; sprite: number } {
  const spec = SHELF_DENSITY[density];
  const counts = groups.filter((count) => count > 0);
  if (width < 80 || height < 80 || counts.length === 0) return floor;
  const widest = Math.max(...counts);
  const minCell = Math.max(spec.sprite + spec.gap + 24, density === "compact" ? spec.sprite + 8 : 176);
  const ideal = Math.min(8, Math.max(3, Math.floor((width + spec.gap) / (minCell + spec.gap))));
  let cols = Math.max(1, Math.min(ideal, widest));
  while (cols > 1 && cellWidth(width, cols, spec.gap) < floor.sprite + 8) cols -= 1;
  const cell = cellWidth(width, cols, spec.gap);
  const sprite = Math.floor(Math.min(spec.sprite, Math.max(floor.sprite, cell - spec.pad * 2 - 4)));
  return { cols, sprite };
}

function cellWidth(width: number, cols: number, gap: number): number {
  return (width - gap * Math.max(0, cols - 1)) / Math.max(1, cols);
}
