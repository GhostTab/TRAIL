import type { Memory, Point } from "./store";
import { formatDate } from "./dateSelection";
const flags = new Set([
  "hidden",
  "archived",
  "deleted",
  "private",
  "excluded",
  "excludefromdrop",
  "excludefromrelive",
]);
export function detailContent(m: Memory, p?: Point) {
  const date = [m.date, m.end]
    .filter(Boolean)
    .map((v) => formatDate(v, !!m.end))
    .join(" – ");
  const title =
    m.title.trim() ||
    p?.name ||
    m.details.Event?.trim() ||
    m.details["Movie title"]?.trim() ||
    date ||
    m.category;
  const entries = Object.entries(m.details);
  return {
    date,
    title,
    facts: entries.filter(
      ([k, v]) =>
        !flags.has(k.toLowerCase()) &&
        k !== "Mood" &&
        k !== "Time" &&
        !!v.trim() &&
        v.trim() !== title,
    ),
    excluded: entries.some(
      ([k, v]) =>
        flags.has(k.toLowerCase()) &&
        ["yes", "1", "true"].includes(v.trim().toLowerCase()),
    ),
  };
}
export function mosaic(photos: string[]) {
  return photos.slice(1, 5).map((id, i) => ({
    id,
    index: i + 1,
    remaining: i === 3 ? photos.length - 5 : 0,
  }));
}
export function advance(index: number, count: number, delta: number) {
  return count ? (index + delta + count) % count : 0;
}
export function canRelive(
  photos: string[],
  excluded: boolean,
  archived: boolean,
) {
  return photos.length > 1 && !excluded && !archived;
}
