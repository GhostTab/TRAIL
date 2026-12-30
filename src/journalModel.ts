import type { Memory } from "./store";
export type Keepsake = { id: string; caption: string };
export function meaningful(m: Memory, items: Keepsake[]) {
  return !!(
    m.title.trim() ||
    m.notes.trim() ||
    m.photos.length ||
    items.length ||
    Object.entries(m.details).some(
      ([k, v]) => k !== "Time" && k !== "Mood" && v.trim(),
    )
  );
}
export function reorder(keys: string[], from: number, to: number) {
  if (from < 0 || from >= keys.length) return keys;
  const next = keys.slice();
  const [key] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, key);
  return next;
}
export function metadata(exif?: Record<string, unknown> | null) {
  const match = String(
    exif?.DateTimeOriginal ?? exif?.DateTimeDigitized ?? "",
  ).match(/^(\d{4}):(\d\d):(\d\d)/);
  const raw = match?.slice(1).join("-");
  const date =
    raw &&
    Number.isFinite(Date.parse(raw)) &&
    new Date(raw).toISOString().startsWith(raw)
      ? raw
      : undefined;
  const lat = exif?.GPSLatitude,
    lon = exif?.GPSLongitude;
  const coords =
    typeof lat === "number" &&
    typeof lon === "number" &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    (lat !== 0 || lon !== 0)
      ? {
          lat: exif?.GPSLatitudeRef === "S" ? -Math.abs(lat) : lat,
          lon: exif?.GPSLongitudeRef === "W" ? -Math.abs(lon) : lon,
        }
      : undefined;
  return { date, coords };
}
