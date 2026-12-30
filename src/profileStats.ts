import type { Memory, Point } from "./store";
import { pad, readable } from "./calendar";
export type Range = { from: string; to: string };
export const anytime = { from: "", to: "" };
export const count = (n: number, one = "memory", many = "memories") =>
  n.toLocaleString() + " " + (n === 1 ? one : many);
export function eligible(memories: Memory[], hidden: Set<string>) {
  return memories
    .filter((m) => !hidden.has(m.id))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
export function inPeriod(items: Memory[], { from, to }: Range) {
  if (!from && !to) return items;
  return items.filter(
    (m) =>
      m.date &&
      (!from || m.date >= from) &&
      (!to || m.date.slice(0, to.length) <= to),
  );
}
export function group(items: Memory[], key: (m: Memory) => string) {
  const map = new Map<string, Memory[]>();
  for (const m of items) {
    const k = key(m);
    if (!k) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(m);
  }
  return map;
}
export function summarize(
  items: Memory[],
  places: Map<string, Point>,
  likes: Set<string>,
) {
  const dated = items.filter((m) => m.date),
    days = group(dated, (m) => (m.date.length === 10 ? m.date : ""));
  const years = group(dated, (m) => m.date.slice(0, 4)),
    months = group(dated, (m) =>
      m.date.length >= 7 ? m.date.slice(0, 7) : "",
    );
  const byPlace = group(items, (m) =>
    m.place && places.has(m.place) ? m.place : "",
  );
  const categories = group(items, (m) => m.category.trim() || "Other");
  const favorites = items.filter((m) => likes.has(m.id)),
    photos = items.reduce((n, m) => n + m.photos.length, 0);
  const albums = new Set(items.flatMap((m) => m.albums));
  const rank = (map: Map<string, Memory[]>) =>
    Array.from(map).sort((a, b) => b[1].length - a[1].length);
  const topMonth = rank(months)[0],
    topPlace = rank(byPlace)[0],
    topCategory = rank(categories)[0];
  const insights: string[] = [];
  if (topMonth && months.size > 1)
    insights.push(
      readable(topMonth[0]) + " holds " + count(topMonth[1].length) + ".",
    );
  if (days.size > 1)
    insights.push(
      "You've saved moments from " +
        count(days.size, "different day", "different days") +
        ".",
    );
  if (topCategory && topCategory[1].length > 1)
    insights.push(topCategory[0] + " · " + count(topCategory[1].length));
  if (topPlace && topPlace[1].length > 1)
    insights.push(
      count(topPlace[1].length) + " at " + places.get(topPlace[0])!.name + ".",
    );
  if (photos)
    insights.push(
      count(photos, "photo", "photos") +
        " across " +
        count(items.filter((m) => m.photos.length).length) +
        ".",
    );
  const milestones = [1, 10, 50, 100, 250, 500, 1000]
    .filter((n) => n <= items.length)
    .map((n) => (n === 1 ? "First memory" : count(n)));
  if (albums.size) milestones.push("First collection with memories");
  if (years.size > 1) milestones.push("Memories across multiple years");
  if (categories.has("Concert")) milestones.push("First concert memory");
  return {
    items,
    days,
    months,
    years,
    places: rank(byPlace),
    categories: rank(categories),
    photos,
    favorites,
    albums,
    first: dated[0],
    latest: dated[dated.length - 1],
    insights,
    milestones,
  };
}
export type Summary = ReturnType<typeof summarize>;
export function monthDays(month: string) {
  const [y, m] = month.split("-").map(Number);
  return Array.from(
    { length: new Date(Date.UTC(y, m, 0)).getUTCDate() },
    (_, i) => month + "-" + pad(i + 1),
  );
}
export function activity(s: Summary, period: Range): [string, number][] {
  const { from, to } = period;
  if (from.length >= 7 && from.slice(0, 7) === to.slice(0, 7))
    return monthDays(from.slice(0, 7))
      .filter((d) => d >= from && d.slice(0, to.length) <= to)
      .map((k) => [k, s.days.get(k)?.length || 0]);
  if (from && from.slice(0, 4) === to.slice(0, 4))
    return Array.from(
      { length: 12 },
      (_, i) => from.slice(0, 4) + "-" + pad(i + 1),
    )
      .filter((k) => k >= from.slice(0, 7) && k.slice(0, to.length) <= to)
      .map((k) => [k, s.months.get(k)?.length || 0]);
  return Array.from(s.years, ([k, v]) => [k, v.length]);
}
export function caption(m: Memory, places: Map<string, Point>) {
  return (
    m.title.trim() ||
    m.details.Event ||
    places.get(m.place || "")?.name ||
    m.category ||
    readable(m.date) ||
    "Memory"
  );
}
