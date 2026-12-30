import type { Memory, Archive } from "./store";
import { readable } from "./calendar";
export type Album = Archive["collections"][number];
export const defaults = {
  from: "",
  to: "",
  location: "",
  media: "",
  favorites: false,
};
export type Extra = typeof defaults;
export function searchIndex(
  data: Pick<Archive, "places" | "collections" | "memories">,
) {
  const places = new Map(
    data.places.map((p) => [
      p.id,
      [p.name, p.city, p.address, p.category].join(" ").toLowerCase(),
    ]),
  );
  const names = new Map(data.collections.map((c) => [c.id, c.name]));
  return new Map(
    data.memories.map((m) => {
      const location = places.get(m.place || "") || "";
      return [
        m.id,
        {
          location,
          text: [
            m.title,
            m.notes,
            m.category,
            m.companions,
            m.date,
            readable(m.date),
            m.end,
            location,
            ...Object.values(m.details),
            ...m.albums.map((id) => names.get(id)),
          ]
            .join(" ")
            .toLowerCase(),
        },
      ];
    }),
  );
}
export function matches(
  m: Memory,
  index: ReturnType<typeof searchIndex>,
  q: string,
  f: Extra,
  likes: Set<string>,
) {
  const info = index.get(m.id)!;
  return (
    (!q || info.text.includes(q.trim().toLowerCase())) &&
    (!f.location || info.location.includes(f.location.trim().toLowerCase())) &&
    (!f.favorites || likes.has(m.id)) &&
    (!f.media ||
      (f.media === "Photos" ? !!m.photos.length : !m.photos.length)) &&
    (!f.from || m.date >= f.from) &&
    (!f.to || (!!m.date && m.date.slice(0, f.to.length) <= f.to))
  );
}
export type Cell = { m: Memory; id: string; photo?: string };
export type Line = {
  key: string;
  date: string;
  cells: Cell[];
  offset: number;
  length: number;
};
export function galleryRows(
  items: Memory[],
  media: boolean,
  cols: number,
  size: number,
  rowHeight = size + 2,
) {
  const rows: Line[] = [],
    sticky: number[] = [];
  let offset = 0,
    last: string | undefined,
    row: Line | undefined;
  for (const m of items) {
    const date = m.date.slice(0, 7);
    if (media && !m.photos.length) continue;
    if (date !== last) {
      sticky.push(rows.length);
      rows.push({ key: "month" + date, date, cells: [], offset, length: 44 });
      offset += 44;
      last = date;
      row = undefined;
    }
    for (let i = 0; i < (media ? m.photos.length : 1); i++) {
      const id = m.id + ":" + i;
      if (!row || row.cells.length === cols) {
        row = { key: id, date, cells: [], offset, length: rowHeight };
        rows.push(row);
        offset += rowHeight;
      }
      row.cells.push({ m, id, photo: m.photos[i] });
    }
  }
  return { rows, sticky, height: offset };
}
export function periodAt(rows: Line[], sticky: number[], offset: number) {
  let l = 0,
    h = sticky.length - 1;
  while (l < h) {
    const mid = Math.ceil((l + h) / 2);
    if (rows[sticky[mid]].offset <= offset) l = mid;
    else h = mid - 1;
  }
  return sticky[l];
}
export function byDate(items: Memory[]) {
  const days = new Map<string, Memory[]>();
  for (const m of items) {
    if (!days.has(m.date)) days.set(m.date, []);
    days.get(m.date)!.push(m);
  }
  return days;
}
export function membership(m: Memory, id: string, add: boolean) {
  return add
    ? Array.from(new Set([...m.albums, id]))
    : m.albums.filter((a) => a !== id);
}

export function changeFlags(
  set: Set<string>,
  chosen: Memory[],
  remove: boolean,
) {
  const next = new Set(set);
  for (const m of chosen) {
    if (remove) next.delete(m.id);
    else next.add(m.id);
  }
  return next;
}

export function galleryTitle(m: Memory, location: string) {
  const event = Object.entries(m.details).find(
    ([key, value]) =>
      /^(event|establishment|restaurant|venue|tour|artist|exhibition|destination|activity|teams)( name)?$/i.test(
        key,
      ) && value.trim(),
  )?.[1];
  return (
    m.title.trim() ||
    event?.trim() ||
    location.trim() ||
    [m.category.trim(), readable(m.date)].filter(Boolean).join(" \u00b7 ") ||
    "Undated"
  );
}
export function galleryMetrics(width: number, cols: number, fontScale: number) {
  const compact = cols > 2,
    list = cols === 1;
  const inset = compact ? 4 : width < 360 ? 12 : 16,
    gap = compact ? 4 : width < 360 ? 12 : 14;
  const cell = Math.max(1, (width - inset * 2 - gap * (cols - 1)) / cols);
  const cover = list ? Math.min(104, Math.round(cell * 0.32)) : cell;
  const scale = Math.max(1, Math.min(1.4, fontScale));
  const content = compact
    ? cover
    : list
      ? Math.max(cover, Math.ceil(104 * scale) + 8)
      : cover + Math.ceil(74 * scale) + 12;
  return {
    compact,
    list,
    inset,
    gap,
    cell,
    cover,
    content,
    length: content + (compact ? 4 : 20),
  };
}
export function anchorOffset(before: Line[], after: Line[], y: number) {
  const line = before.find(
    (r) => r.offset + r.length > y + 44 && r.cells.length,
  );
  if (!line) return 0;
  const target = after.find((r) =>
    r.cells.some((cell) => cell.id === line.cells[0].id),
  );
  return target ? Math.max(0, target.offset - 44) : 0;
}
