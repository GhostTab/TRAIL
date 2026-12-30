import { pad } from "./calendar";
export type Period = { from: string; to: string };
export const yearKey = (y: number) => String(y).padStart(4, "0");
export function localDate(now = new Date()) {
  return [
    yearKey(now.getFullYear()),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join("-");
}
// Use UTC only as a Gregorian calendar calculator. Input values represent dates, never instants.
export function civil(y: number, m: number, d = 1) {
  const x = new Date(0);
  x.setUTCFullYear(y, m - 1, d);
  return x;
}
export function key(d: Date) {
  return [
    yearKey(d.getUTCFullYear()),
    pad(d.getUTCMonth() + 1),
    pad(d.getUTCDate()),
  ].join("-");
}
export function parseDate(value: string) {
  const [y, m = 1, d = 1] = value.split("-").map(Number);
  return civil(y, m, d);
}
const formats = new Map<string, Intl.DateTimeFormat>();
export function formatDate(value: string, short = false) {
  if (!value) return "";
  const id = value.length + String(short);
  let fmt = formats.get(id);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(undefined, {
      calendar: "gregory",
      timeZone: "UTC",
      year: "numeric",
      month: value.length > 4 ? (short ? "short" : "long") : undefined,
      day: value.length > 7 ? "numeric" : undefined,
    });
    formats.set(id, fmt);
  }
  return fmt.format(parseDate(value));
}
export function calendarGrid(year: number, month: number) {
  const offset = civil(year, month).getUTCDay();
  return Array.from({ length: 42 }, (_, i) => {
    const day = civil(year, month, 1 + i - offset);
    return day.getUTCFullYear() < 1 || day.getUTCFullYear() > 9999
      ? ""
      : key(day);
  });
}
export function allowed(value: string, min = "", max = "9999-12-31") {
  return !!value && value >= min && value.slice(0, max.length) <= max;
}
export function intersects(prefix: string, min = "", max = "9999-12-31") {
  return (
    prefix >= min.slice(0, prefix.length) && prefix.slice(0, max.length) <= max
  );
}
export function selectEnd(from: string, to: string): Period {
  return from.slice(0, to.length) > to ? { from: to, to: from } : { from, to };
}
export function presets(today: string) {
  const d = parseDate(today),
    y = d.getUTCFullYear(),
    m = d.getUTCMonth() + 1;
  const sunday = d.getUTCDate() - d.getUTCDay();
  return [
    {
      label: "This week",
      from: key(civil(y, m, sunday)),
      to: key(civil(y, m, sunday + 6)),
    },
    {
      label: "This month",
      from: key(civil(y, m)),
      to: key(civil(y, m + 1, 0)),
    },
    {
      label: "Last month",
      from: key(civil(y, m - 1)),
      to: key(civil(y, m, 0)),
    },
    {
      label: "This year",
      from: yearKey(y) + "-01-01",
      to: yearKey(y) + "-12-31",
    },
    {
      label: "Last year",
      from: yearKey(y - 1) + "-01-01",
      to: yearKey(y - 1) + "-12-31",
    },
  ];
}
