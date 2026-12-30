import type { Memory, Point } from "./store";
import type { Region } from "react-native-maps";
export const coord = (p: Point) => ({ latitude: p.lat!, longitude: p.lon! });
export const site = (p: Point) => (p.lat == null ? p.id : p.lat + "," + p.lon);
export function visible(p: Point, r: Region, pad = 0.5) {
  return (
    p.lat != null &&
    p.lon != null &&
    Math.abs(p.lat - r.latitude) <= r.latitudeDelta * pad &&
    Math.abs(((p.lon - r.longitude + 540) % 360) - 180) <=
      r.longitudeDelta * pad
  );
}
export function locations(points: Point[], memories: Memory[]) {
  const sites = new Map<string, { point: Point; items: Memory[] }>(),
    ids = new Map<string, string>();
  for (const point of points) {
    const k = site(point);
    ids.set(point.id, k);
    if (!sites.has(k)) sites.set(k, { point, items: [] });
  }
  for (const m of memories)
    if (m.place) sites.get(ids.get(m.place)!)?.items.push(m);
  return [...sites.values()];
}
export type Site = ReturnType<typeof locations>[number];
export function clusters(
  sites: Site[],
  r: Region,
  width: number,
  focus?: string,
) {
  const cells = new Map<string, Site[]>();
  const scale = Math.max(1e-8, (r.longitudeDelta * 68) / width);
  const vertical =
    scale * Math.max(0.15, Math.cos((r.latitude * Math.PI) / 180));
  const longitude = (p: Point) => ((p.lon! - r.longitude + 540) % 360) - 180;
  for (const s of sites) {
    const p = s.point;
    if (!visible(p, r, 0.72)) continue;
    if (site(p) === focus) {
      cells.set("active", [s]);
      continue;
    }
    const x = Math.floor(longitude(p) / scale),
      y = Math.floor(p.lat! / vertical);
    // Also test neighboring cells so two pins straddling a grid line don't overlap.
    let group: Site[] | undefined;
    for (let i = x - 1; i <= x + 1 && !group; i++) {
      for (let j = y - 1; j <= y + 1; j++) {
        const candidate = cells.get(i + ":" + j);
        if (!candidate) continue;
        const first = candidate[0].point;
        if (
          Math.abs(longitude(first) - longitude(p)) < scale &&
          Math.abs(first.lat! - p.lat!) < vertical
        ) {
          group = candidate;
          break;
        }
      }
    }
    if (group) group.push(s);
    else cells.set(x + ":" + y, [s]);
  }
  return [...cells.values()];
}
export function validDate(s: string) {
  return (
    !s ||
    (/^\d{4}(-\d\d(-\d\d)?)?$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s))
  );
}
