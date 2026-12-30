import type { Point, Memory, repository } from "./store";
type Repo = ReturnType<typeof repository>;
export type Status = "Visited" | "Lived" | "Favorite";
export type Marks = Record<
  string,
  { point: Point; flags: Status[]; savedAt?: number; visit?: string }
>;
export function readMarks(repo: Pick<Repo, "get">): Marks {
  const raw: Record<string, Marks[string] & { kind?: Status }> = JSON.parse(
    repo.get("map.marks") || "{}",
  );
  return Object.fromEntries(
    Object.entries(raw).map(([key, m]) => [
      key,
      {
        ...m,
        point: { ...m.point, saved: 0 },
        flags: m.flags ?? (m.kind ? [m.kind] : []),
      },
    ]),
  );
}
export function toggleMark(marks: Marks, p: Point, kind: Status, date = "") {
  const result = { ...marks },
    old = marks[p.id],
    flags = old?.flags ?? [];
  const active = flags.includes(kind);
  const next = active ? flags.filter((x) => x !== kind) : [...flags, kind];
  if (!next.length) delete result[p.id];
  else
    result[p.id] = {
      point: { ...p, saved: 0 },
      flags: next,
      savedAt: active ? old.savedAt : Date.now(),
      visit: kind === "Visited" ? (active ? "" : date) : old?.visit,
    };
  return result;
}
export function changeMark(repo: Repo, p: Point, kind: Status) {
  const marks = readMarks(repo);
  const historyKey = "map.visit." + p.id;
  if (kind === "Visited" && marks[p.id]?.flags.includes(kind))
    repo.set(historyKey, marks[p.id].visit || "");
  repo.set(
    "map.marks",
    JSON.stringify(
      toggleMark(
        marks,
        p,
        kind,
        kind === "Visited" ? repo.get(historyKey) : "",
      ),
    ),
  );
}
export function placeRows(
  places: Point[],
  memories: Memory[],
  marks: Marks,
  times: Record<string, number>,
) {
  const grouped = new Map<string, Memory[]>();
  for (const m of memories)
    if (m.place) {
      const a = grouped.get(m.place) ?? [];
      a.push(m);
      grouped.set(m.place, a);
    }
  return [...new Map(places.map((p) => [p.id, p])).values()].flatMap((p) => {
    const mark = marks[p.id],
      items = grouped.get(p.id) ?? [];
    const flags = [...(p.saved ? ["Bookmark"] : []), ...(mark?.flags ?? [])];
    if (!flags.length && !items.length) return [];
    return [
      {
        p,
        flags,
        items,
        cover: items.find((m) => m.photos.length),
        visit: mark?.visit || "",
        recent: Math.max(
          mark?.savedAt || 0,
          p.saved ? times[p.id] || 0 : 0,
          ...items.map((m) => m.created),
        ),
        text: [p.name, p.address, p.city, p.category].join(" ").toLowerCase(),
      },
    ];
  });
}
export type PlaceRow = ReturnType<typeof placeRows>[number];
export function browse(
  rows: PlaceRow[],
  q: string,
  filter: string,
  sort: string,
  distance: (p: Point) => number,
) {
  return rows
    .filter(
      (r) =>
        (filter === "All" || r.flags.includes(filter)) &&
        r.text.includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => {
      switch (sort) {
        case "Alphabetical":
          return a.p.name.localeCompare(b.p.name);
        case "Most memories":
          return b.items.length - a.items.length;
        case "Recently visited":
          return b.visit.localeCompare(a.visit);
        case "Nearest":
          return distance(a.p) - distance(b.p);
        default:
          return b.recent - a.recent;
      }
    });
}

export const placeFilters = [
  "All",
  "Bookmark",
  "Favorite",
  "Visited",
  "Lived",
] as const;
export function directory(
  places: Point[],
  marks: Marks,
  times: Record<string, number>,
) {
  const rows = placeRows(places, [], marks, times);
  const counts = placeFilters.map((k) =>
    k === "All" ? rows.length : rows.filter((r) => r.flags.includes(k)).length,
  );
  return { rows, counts };
}
