import type { Memory } from "./store";
import { readable } from "./calendar";
import { localDay } from "./trailStops";

export function timeline(memories: Memory[], today: string) {
  const date = new Date(today + "T12:00:00");
  date.setDate(date.getDate() - 1);
  const yesterday = localDay(date);
  let previous = "";
  return memories
    .slice()
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.created - a.created ||
        a.id.localeCompare(b.id),
    )
    .map((memory, index) => {
      const d = memory.date;
      const group = !d
        ? "Undated"
        : d === today
          ? "Today"
          : d === yesterday
            ? "Yesterday"
            : readable(d);
      const separator = previous === group ? "" : group;
      previous = group;
      return {
        memory,
        index,
        separator,
      };
    });
}
export type Moment = ReturnType<typeof timeline>[number];

export function dropOrder(
  memories: Memory[],
  today: string,
  recent: string[],
  views: Record<string, string>,
) {
  const month = today.slice(0, 7);
  const score = (m: Memory) => {
    const seen = recent.indexOf(m.id);
    if (seen >= 0) return -100 + seen;
    if (views[m.id]) return -1;
    return (
      (m.date.length === 10 && m.date.slice(5) === today.slice(5) ? 16 : 0) +
      (Number(m.rating) >= 4 ? 4 : 0) +
      (m.date.slice(0, 4) < today.slice(0, 4) ? 2 : 0)
    );
  };
  return memories
    .filter((m) => {
      const d = m.end || m.date;
      return (
        m.photos.length &&
        m.date &&
        d.slice(0, 7) < month.slice(0, d.length) &&
        ![
          "hidden",
          "archived",
          "deleted",
          "private",
          "excluded",
          "excludeFromDrop",
        ].some((key) =>
          ["1", "true", "yes"].includes(m.details[key]?.toLowerCase()),
        )
      );
    })
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        a.date.localeCompare(b.date) ||
        a.id.localeCompare(b.id),
    );
}
export function greeting(hour: number, name: string) {
  const time = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return "Good " + time + (name.trim() ? ", " + name.trim() : "") + ".";
}
