import order from "../data/disp-order.json";

/** race_trophy.disp_order from the game. Trophy id is the race id. */
export const DISP_ORDER: Record<string, number> = order;

export function dispOrder(id: string): number {
  return DISP_ORDER[id] ?? Number.MAX_SAFE_INTEGER;
}

export function byDispOrder(a: { id: string; name: string }, b: { id: string; name: string }): number {
  return dispOrder(a.id) - dispOrder(b.id) || a.name.localeCompare(b.name);
}
