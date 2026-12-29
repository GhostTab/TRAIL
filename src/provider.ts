export type Coord = [number, number];
export type Result = {
  name: string;
  city: string;
  lon: number;
  lat: number;
  external: string;
  address: string;
  category: string;
  distance?: number;
};
export type Request = {
  mode: "full" | "search" | "reverse" | "nearby";
  text?: string;
  center?: Coord;
  category?: string;
  bounds?: [number, number, number, number];
  radius?: number;
};
export interface PlaceSearchProvider {
  find: (r: Request, s: AbortSignal) => Promise<Result[]>;
}
export const apiKey = process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY?.trim();
export function geo(key = apiKey, http = fetch): PlaceSearchProvider {
  const cache = new Map<string, { when: number; rows: Result[] }>();
  return {
    async find(
      { mode, text = "", center, bounds, category, radius = 1200 },
      signal,
    ) {
      const token = JSON.stringify([
        mode,
        text.trim().toLowerCase(),
        center,
        bounds,
        category,
        radius,
      ]);
      const hit = cache.get(token);
      if (hit && Date.now() - hit.when < 180000) return hit.rows;
      if (mode === "search" && text.trim().length < 3) return [];
      if (!key)
        throw Error(
          "Search needs a Geoapify key. Use a saved place or custom pin.",
        );
      const q = new URLSearchParams({
        apiKey: key,
        limit: mode === "nearby" ? "18" : "7",
      });
      if (mode === "search" || mode === "full") q.set("text", text.trim());
      if (center) {
        if (mode === "reverse") {
          q.set("lon", String(center[0]));
          q.set("lat", String(center[1]));
        } else q.set("bias", "proximity:" + center.join(","));
        if (mode === "nearby") {
          q.set(
            "filter",
            bounds
              ? "rect:" + bounds.join(",")
              : "circle:" + center.join(",") + "," + radius,
          );
          q.set(
            "categories",
            category ||
              "catering,tourism,entertainment,leisure,commercial,accommodation,sport",
          );
        }
      }
      const path = {
        full: "v1/geocode/search",
        nearby: "v2/places",
        reverse: "v1/geocode/reverse",
        search: "v1/geocode/autocomplete",
      }[mode];
      const response = await http(
        "https://api.geoapify.com/" + path + "?" + q.toString(),
        { signal },
      );
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Search quota reached. Try later."
            : response.status === 401 || response.status === 403
              ? "Check the Geoapify key."
              : "Search service unavailable.",
        );
      let data = await response.json();
      if (
        mode === "search" &&
        text.trim().length >= 5 &&
        (!data.features?.length ||
          (/\bcity$/i.test(text) &&
            !data.features.some(
              (x: { properties: { result_type: string } }) =>
                x.properties.result_type === "city",
            )))
      ) {
        const full = await http(
          "https://api.geoapify.com/v1/geocode/search?" + q.toString(),
          { signal },
        );
        if (full.ok)
          data = {
            features: [
              ...((await full.json()).features || []),
              ...(data.features || []),
            ],
          };
      }
      const out = new Map<string, Result>();
      for (const f of data.features || []) {
        const p = f.properties || {},
          lon = p.lon ?? f.geometry?.coordinates?.[0],
          lat = p.lat ?? f.geometry?.coordinates?.[1],
          name = p.name || p.address_line1 || p.formatted;
        if (
          !Number.isFinite(lon) ||
          !Number.isFinite(lat) ||
          Math.abs(lon) > 180 ||
          Math.abs(lat) > 90 ||
          typeof name !== "string"
        )
          continue;
        out.set(p.place_id || name + lon + lat, {
          name,
          city: p.city || "",
          external: p.place_id || "",
          lon,
          lat,
          address:
            p.formatted ||
            p.address_line2 ||
            [p.city, p.state, p.country].filter(Boolean).join(", "),
          category: p.categories?.[0] || p.result_type || "",
          distance: p.distance,
        });
      }
      const rows = [...out.values()].slice(0, mode === "nearby" ? 18 : 8);
      if (!signal.aborted) {
        if (cache.size >= 40) cache.delete(cache.keys().next().value!);
        cache.set(token, { when: Date.now(), rows });
      }
      return rows;
    },
  };
}
export function latest(provider: PlaceSearchProvider) {
  let active: AbortController | undefined,
    timer: ReturnType<typeof setTimeout>,
    last = 0;
  function cancel() {
    active?.abort();
    clearTimeout(timer);
  }
  return {
    cancel,
    run(r: Request, done: (a: Result[], msg: string) => void) {
      cancel();
      const c = (active = new AbortController());
      timer = setTimeout(
        async () => {
          last = Date.now();
          const timeout = setTimeout(() => {
            if (!c.signal.aborted) {
              c.abort();
              done([], "Search timed out. Use a custom place.");
            }
          }, 10000);
          try {
            const a = await provider.find(r, c.signal);
            if (!c.signal.aborted)
              done(a, a.length ? "" : "No matches. Try a custom place.");
          } catch (e) {
            if (!c.signal.aborted)
              done(
                [],
                e instanceof TypeError
                  ? "Offline or service unavailable. Use a custom place."
                  : (e as Error).message,
              );
          } finally {
            clearTimeout(timeout);
          }
        },
        Math.max(r.mode === "search" ? 420 : 0, last + 500 - Date.now()),
      );
    },
  };
}
