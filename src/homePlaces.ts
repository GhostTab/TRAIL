import type { Memory, Point } from "./store";
// Memories arrive newest first. Preserve that order and append unvisited bookmarks.
export function homePlaces(
  places: Point[],
  recent: Memory[],
  category: string,
) {
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows = new Map<
    string,
    { place: Point; count: number; category: string }
  >();
  for (const v of recent) {
    if (!v.place || (category && v.category !== category)) continue;
    const p = byId.get(v.place);
    if (!p) continue;
    const row = rows.get(p.id);
    if (row) row.count++;
    else rows.set(p.id, { place: p, count: 1, category: v.category });
  }
  if (!category)
    for (const p of places)
      if (p.saved && !rows.has(p.id))
        rows.set(p.id, { place: p, count: 0, category: "" });
  return [...rows.values()];
}
