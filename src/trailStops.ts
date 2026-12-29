import type { Memory, Point } from "./store";

// The archive supplies newest-first records, with creation time breaking date ties.
export function trailStops(memories: Memory[], places: Point[]) {
  const mapped = new Map(
    places.filter((p) => p.lat != null && p.lon != null).map((p) => [p.id, p]),
  );
  return memories
    .flatMap((memory) => {
      const place = memory.place && mapped.get(memory.place);
      return place ? [{ memory, place }] : [];
    })
    .reverse();
}

export const trailHeight = 144;

// Screen y increases downward. Keep the 48-point targets inside the ribbon.
export function trailLevels(dates: string[]): number[] {
  const levels: number[] = [];
  let previous = NaN;
  for (const date of dates) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? Date.parse(date + "T00:00:00Z") / 86400000
      : NaN;
    const gap = day - previous;
    const y = levels[levels.length - 1] ?? trailHeight / 2;
    let next = levels.length === 0 ? 72 : y <= 72 ? 90 : 54;
    if (gap === 1) next = y <= 28 ? 32 : Math.max(24, y - 32);
    else if (gap >= 7) next = y >= 110 ? 104 : 120;
    else if (gap === 0)
      next =
        y <= 44
          ? y <= 28
            ? 34
            : 24
          : y >= 100
            ? y >= 110
              ? 102
              : 120
            : next;
    levels.push(next);
    previous = day;
  }
  return levels;
}

export function trailY(levels: number[], position: number) {
  "worklet";
  const index = Math.floor(position);
  const u = position - index;
  const y = levels[index] ?? 72;
  return y + ((levels[index + 1] ?? y) - y) * u * u * (3 - 2 * u);
}

export function localDay(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function dailyHighlight(
  memories: Memory[],
  places: Point[],
  day: string,
  saved = "",
  views: Record<string, string> = {},
) {
  const dated = trailStops(memories, places).filter(
    ({ memory }) => memory.date,
  );
  const [previous, priorId, priorLabel] = saved.split("|");
  const number = Date.parse(day) / 86400000;
  const newest = dated[dated.length - 1];
  if (!newest) return;
  const first = new Set<string>();
  const firstIds = new Set<string>();
  for (const m of [...memories].reverse()) {
    if (m.date && !first.has(m.category)) {
      first.add(m.category);
      firstIds.add(m.id);
    }
  }
  const groups = [
    { label: "Your latest trail", items: [newest] },
    {
      label: "Rediscover",
      items: dated
        .filter(
          ({ memory: m }) =>
            day.slice(0, 7) > m.date.slice(0, 7) &&
            number - Date.parse(views[m.id] || "1970-01-01") / 86400000 >= 14,
        )
        .sort((a, b) =>
          (views[a.memory.id] || "").localeCompare(views[b.memory.id] || ""),
        ),
    },
    {
      label: "A favorite",
      items: dated.filter(({ memory: m }) => Number(m.rating) >= 4),
    },
    {
      label: "A first moment",
      items: dated.filter(({ memory: m }) => firstIds.has(m.id)),
    },
  ];
  const anniversary = dated.filter(
    ({ memory: m }) =>
      m.date.length === 10 && m.date < day && m.date.slice(5) === day.slice(5),
  );
  const options = anniversary.length
    ? [{ label: "On this day", items: anniversary }]
    : groups.map((_, i) => groups[(number + i) % groups.length]);
  let stop =
    previous === day ? dated.find((x) => x.memory.id === priorId) : undefined;
  let label = priorLabel;
  if (!stop) {
    for (const group of options) {
      const candidates = group.items.filter((x) => x.memory.id !== priorId);
      if (!candidates.length) continue;
      stop =
        candidates[
          group.label === "Rediscover"
            ? 0
            : Math.floor(number / 4) % candidates.length
        ];
      label = group.label;
      break;
    }
    if (!stop) {
      stop = options[0].items[0] ?? newest;
      label = anniversary.length ? "On this day" : "Your latest trail";
    }
  }

  if (!stop) return;
  const { memory, place } = stop;
  const subject = [
    memory.title,
    memory.details.Event,
    memory.details.Tour,
    memory.details.Exhibition,
    place.name,
  ]
    .find((value) => value?.trim())
    ?.trim();
  if (!subject) return;
  return {
    id: memory.id,
    date: memory.date,
    subject,
    label,
    levels: trailLevels(
      dated.slice(0, dated.indexOf(stop) + 1).map((s) => s.memory.date),
    ).slice(-5),
  };
}
