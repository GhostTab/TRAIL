import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Keyboard,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useReducedMotion,
} from "react-native-reanimated";
import MapView, { Marker, type Region } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MapPin,
  Bookmark,
  SlidersHorizontal,
  Navigation,
  Compass,
  X,
  Search,
  LocateFixed,
  Maximize2,
  Layers,
  Heart,
  House,
  Flag,
  Images,
} from "lucide-react-native";
import { manual, resolvePoint, Credit } from "./maps";
import { type Coord, type Request, geo, latest } from "./provider";
import { B, Field, T, Row, useT } from "./ui";
import { Action, IconButton, Sheet, Notice, SearchBar, toast } from "./kit";
import { filtered } from "./Library";
import { locate } from "./locate";
import { TrailMascot } from "./TrailMascot";
import { trailStops } from "./trailStops";
import { Preview } from "./MapPreview";
import { SavedPlaces } from "./SavedPlaces";
import { readMarks, changeMark, type Status } from "./placeStatus";
import { locations, visible, clusters, site, coord } from "./mapModel";
import { GuidePin, MemoryPin, Thumbnail } from "./MemoryPins";
import { MapSearch } from "./MapSearch";
import { clear, Drawer, Greeting, Lens, surface } from "./MapControls";
import { readable } from "./calendar";
import type { repository, Memory, Point } from "./store";
const noLikes = new Set<string>();
const layerIcons = {
  "Personal memories": Images,
  Bookmarks: Bookmark,
  Visited: MapPin,
  Favorites: Heart,
  Lived: House,
  "Visited countries": Flag,
};

type Repo = ReturnType<typeof repository>;
const choices: Record<string, string> = {
  Restaurants: "catering.restaurant",
  Cafés: "catering.cafe",
  Attractions: "tourism.attraction",
  Parks: "leisure.park",
  Shopping: "commercial.shopping_mall",
  Hotels: "accommodation.hotel",
  Museums: "entertainment.museum",
};
function km(a: Coord, p: Point) {
  if (p.lat == null || p.lon == null) return Infinity;
  const r = Math.PI / 180,
    d =
      12742 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.sin(((p.lat - a[1]) * r) / 2) ** 2 +
              Math.cos(a[1] * r) *
                Math.cos(p.lat * r) *
                Math.sin(((p.lon - a[0]) * r) / 2) ** 2,
          ),
        ),
      );
  return d;
}
function distance(a: Coord, p: Point) {
  const d = km(a, p);
  if (!Number.isFinite(d)) return "";
  return d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km";
}
export function Discover({
  hidden,
  repo,
  data,
  refresh,
  found,
  find,
  add,
  open,
  title,
}: {
  hidden: boolean;
  repo: Repo;
  data: ReturnType<Repo["read"]>;
  refresh: () => void;
  found?: Point;
  find: (p?: Point) => void;
  add: (p: Point) => void;
  open: (id: string) => void;
  title: (v: Memory) => string;
}) {
  const { places, memories, collections, marks, likes } = useMemo(
      () => ({
        ...data,
        marks: readMarks(repo),
        likes: new Set<string>(JSON.parse(repo.get("library.likes") || "[]")),
      }),
      [data, repo],
    ),
    t = useT(),
    safe = useSafeAreaInsets();
  const [sheet, show] = useState(""),
    [filter, apply] = useState(clear),
    [region, area] = useState<Region>(),
    [origin, setOrigin] = useState<Coord>(),
    [hits, set] = useState<Point[]>([]),
    [status, say] = useState(""),
    [client] = useState(() => latest(geo())),
    [group, select] = useState(""),
    [last, request] = useState<Request>(),
    [bad, warn] = useState("");
  useEffect(() => () => client.cancel(), [client]);

  const { width, height } = useWindowDimensions(),
    reduce = useReducedMotion(),
    map = useRef<MapView>(null);

  const [limit, more] = useState(32);
  const [level, snap] = useState(found ? 1 : 0),
    [ready, loaded] = useState(false),
    [slow, delay] = useState(false),
    [attempt, retry] = useState(0);
  const [off, hide] = useState<string[]>(() =>
    JSON.parse(repo.get("map.layers") || "[]"),
  );
  const [style, changeStyle] = useState<"standard" | "satellite" | "hybrid">(
    () =>
      repo.get("map.style") === "satellite"
        ? "satellite"
        : repo.get("map.style") === "hybrid"
          ? "hybrid"
          : "standard",
  );
  const [anchor, remember] = useState<Region>(),
    [query, type] = useState(""),
    [sort, order] = useState("Recent"),
    [near, radius] = useState(0),
    [highlight, highlightId] = useState("");
  const active = Object.values(filter).some(Boolean);
  const distanceFromUser = React.useCallback(
    (p: Point) => (origin ? km(origin, p) : Infinity),
    [origin],
  );
  const matching = useMemo(
    () =>
      memories.filter(
        (m) =>
          m.place &&
          filtered(m, filter) &&
          (!filter.favorites || likes.has(m.id)) &&
          (!filter.from || m.date >= filter.from) &&
          (!filter.to ||
            (!!m.date && m.date.slice(0, filter.to.length) <= filter.to)),
      ),
    [memories, filter, likes],
  );
  const stops = useMemo(() => trailStops(matching, places), [matching, places]);
  const allPlaces = useMemo(
    () => [
      ...new Map(
        [...Object.values(marks).map((m) => m.point), ...places].map((p) => [
          p.id,
          p,
        ]),
      ).values(),
    ],
    [marks, places],
  );
  const saved = useMemo(() => {
    const visits = new Set(matching.map((m) => m.place)),
      favorites = new Set(
        matching.filter((m) => likes.has(m.id)).map((m) => m.place),
      );
    return allPlaces
      .filter((p) => {
        if (
          (!off.includes("Personal memories") && visits.has(p.id)) ||
          (!off.includes("Favorites") && favorites.has(p.id))
        )
          return true;
        if (active) return false;
        return (
          (p.saved && !off.includes("Bookmarks")) ||
          marks[p.id]?.flags.some(
            (flag) => !off.includes(flag === "Favorite" ? "Favorites" : flag),
          ) ||
          (p.category === "country" &&
            visits.has(p.id) &&
            !off.includes("Visited countries"))
        );
      })
      .map((p) =>
        off.includes("Bookmarks") || off.includes("Visited countries")
          ? {
              ...p,
              saved: off.includes("Bookmarks") ? (0 as const) : p.saved,
              category:
                off.includes("Visited countries") && p.category === "country"
                  ? undefined
                  : p.category,
            }
          : p,
      );
  }, [allPlaces, matching, marks, off, active, likes]);
  const [address, resolveAddress] = useState("");
  const selected = useMemo(
    () =>
      found &&
      (allPlaces.find((p) => p.id === found.id) ??
        (address ? { ...found, address } : found)),
    [found, address, allPlaces],
  );
  useEffect(() => {
    if (hidden || (!sheet && !level && !selected)) return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (sheet) show("");
      else if (level === 2) snap(1);
      else {
        client.cancel();
        say("");
        set([]);
        find();
        resolveAddress("");
        snap(0);
      }
      return true;
    });
    return () => handler.remove();
  }, [sheet, level, hidden, selected, client, find]);
  const previous = useMemo(() => {
    if (!selected) return [];
    const ids = new Set(
      places.filter((p) => site(p) === site(selected)).map((p) => p.id),
    );
    ids.add(selected.id);
    return memories.filter((m) => m.place && ids.has(m.place));
  }, [selected, memories, places]);
  const sites = useMemo(
    () =>
      locations(
        [...saved, ...(selected ? [] : hits)],
        off.includes("Personal memories")
          ? matching.filter(
              (m) => !off.includes("Favorites") && likes.has(m.id),
            )
          : matching,
      ),
    [saved, hits, matching, likes, off, selected],
  );
  const focus = selected;
  const focusKey = focus && site(focus);
  const groups = useMemo(
    () => (region ? clusters(sites, region, width, focusKey) : []),
    [sites, region, width, focusKey],
  );
  const bottom = safe.bottom + 92,
    top = safe.top + 8;
  const available = height - top - bottom;
  const drawer =
    level === 0
      ? 56
      : Math.max(
          112,
          available * (level === 1 ? 0.39 : selected ? 0.61 : 0.77),
        );
  const panel = drawer;
  const padding = useMemo(
    () => ({
      left: 0,
      right: 0,
      top: top + Math.max(0, Math.min(54, available - panel - 68)),
      bottom: bottom + Math.round(panel),
    }),
    [bottom, top, panel, available],
  );
  const duration = reduce ? 0 : 520;
  function center(
    p: Point,
    span = p.category === "country"
      ? 12
      : p.category === "state"
        ? 2
        : p.category === "city"
          ? 0.11
          : p.category === "street"
            ? 0.019
            : 0.006,
  ) {
    if (p.lat != null)
      map.current?.animateToRegion(
        { ...coord(p), longitudeDelta: span, latitudeDelta: span },
        duration,
      );
  }
  function fit(points: Point[]) {
    const list = points.filter((p) => p.lat != null);
    if (list.length === 1) center(list[0]);
    else if (list.length)
      map.current?.fitToCoordinates(list.map(coord), {
        edgePadding: { left: 40, right: 40, top: 66, bottom: 30 },
        animated: !reduce,
      });
  }
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => delay(true), 12000);
    return () => clearTimeout(timer);
  }, [ready, attempt]);
  function detail(id: string) {
    highlightId(id);
    open(id);
  }
  function choose(p: Point) {
    pin(p);
    center(p);
  }
  function tag(p: Point, kind: Status) {
    if (!p.name.trim()) return warn("Name this pin first.");
    changeMark(repo, p, kind);
    refresh();
  }
  async function gps(around = false) {
    const c = await locate();
    if (!c) return;
    pin();
    setOrigin(c);
    radius(around ? 2 : 0);
    snap(around ? 1 : 0);
    type("");
    map.current?.animateToRegion(
      {
        longitude: c[0],
        latitude: c[1],
        latitudeDelta: around ? 0.045 : 0.012,
        longitudeDelta: around ? 0.045 : 0.012,
      },
      duration,
    );
  }
  const pin = (p?: Point) => {
    client.cancel();
    resolveAddress("");
    set([]);
    say("");
    warn("");
    find(p);
    radius(0);
    snap(p ? 1 : 0);
    show("");
  };
  function run(r: Request) {
    request(r);
    say("Searching…");
    set([]);
    client.run(r, (rows, msg) => {
      if (r.mode === "reverse") resolveAddress(rows[0]?.address || "");
      set(rows.map((x) => resolvePoint(x, allPlaces)));
      if (r.mode === "nearby" && r.bounds && rows.length) snap(1);
      say(msg);
    });
  }
  function search(category: string) {
    if (!region) {
      show("");
      toast("Waiting for map. Pan or zoom to set the area.", "info");
      return;
    }
    set([]);
    select(category);
    remember(region);
    pin();
    const {
      longitude: x,
      latitude: y,
      longitudeDelta: w,
      latitudeDelta: h,
    } = region;
    if (w > 1 || h > 1) {
      say("Zoom in to search a smaller area.");
      request(undefined);
      return;
    }
    run({
      mode: "nearby",
      center: [x, y],
      bounds: [
        Math.max(-180, x - w / 2),
        Math.max(-90, y - h / 2),
        Math.min(180, x + w / 2),
        Math.min(90, y + h / 2),
      ],
      category: choices[category],
    });
  }
  function tap(c: Coord, name?: string, long?: boolean) {
    const dropped = { ...manual(), name: name || "", lon: c[0], lat: c[1] };
    pin(dropped);
    center(dropped, Math.min(region?.longitudeDelta || 0.01, 0.03));
    if (!long) run({ mode: "reverse", center: c });
  }
  const outcome = status ? (
    <Notice
      text={status}
      busy={status === "Searching…"}
      retry={last && status !== "Searching…" ? () => run(last) : undefined}
    />
  ) : null;
  function bookmark(p: Point) {
    if (!p.name.trim()) return warn("Name this pin first.");
    const next = !p.saved;
    repo.bookmark(p, next);
    refresh();
    find({ ...p, saved: next ? 1 : 0 });
    toast(next ? "Place saved" : "Bookmark removed", "success", () => {
      repo.bookmark(p, !next);
      refresh();
      find({ ...p, saved: next ? 0 : 1 });
    });
  }

  const [explored, explore] = useState(false);
  const moved =
    explored &&
    region &&
    anchor &&
    (Math.abs(region.latitude - anchor.latitude) > anchor.latitudeDelta * 0.3 ||
      Math.abs(region.longitude - anchor.longitude) >
        anchor.longitudeDelta * 0.3 ||
      Math.abs(Math.log(region.longitudeDelta / anchor.longitudeDelta)) > 0.55);
  const list = useMemo(() => {
    if (!level || selected) return [];
    const term = query.trim().toLowerCase();
    const items = sites.filter(({ point: p, items }) =>
      near && origin
        ? km(origin, p) <= near && items.length
        : level === 1 && region
          ? visible(p, region)
          : !term ||
            [p.name, p.city, p.address, ...items.map((m) => m.title)]
              .join(" ")
              .toLowerCase()
              .includes(term),
    );
    return items.sort((a, b) =>
      sort === "Name"
        ? a.point.name.localeCompare(b.point.name)
        : sort === "Most memories"
          ? b.items.length - a.items.length
          : (b.items[0]?.date || "").localeCompare(a.items[0]?.date || ""),
    );
  }, [sites, region, level, query, sort, near, origin, selected]);
  const card = { ...surface, backgroundColor: t.paper.slice(0, 7) };
  const empty = !stops.length && !active && !selected && !sites.length;
  const marker =
    selected && !sites.some((s) => site(s.point) === site(selected))
      ? selected
      : undefined;
  const dates = previous
    .map((m) => m.date)
    .filter(Boolean)
    .sort();
  const label = selected
    ? selected.name || "Dropped pin"
    : near
      ? list.reduce((n, s) => n + s.items.length, 0) +
        " memories within " +
        near +
        " km"
      : empty
        ? "Where did your story happen?"
        : (level === 1 ? "In view" : "Places") +
          "  ·  " +
          (level ? list.length : sites.length);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <MapView
        ref={map}
        key={attempt}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: 16,
          longitude: 0,
          latitudeDelta: 110,
          longitudeDelta: 140,
        }}
        toolbarEnabled={false}
        poiClickEnabled
        userInterfaceStyle={t.dark ? "dark" : "light"}
        mapType={style}
        mapPadding={padding}
        onMapReady={() => {
          loaded(true);
          delay(false);
          if (selected) center(selected);
          else fit(saved);
        }}
        onRegionChangeComplete={(r, details) => {
          area(r);
          if (details?.isGesture) explore(true);
          if (!explored && !details?.isGesture) remember(r);
          else remember((old) => old ?? r);
        }}
        onPanDrag={() => {
          if (!explored) explore(true);
          if (level) snap(0);
        }}
        onPress={(e) => {
          if (e.nativeEvent.action === "marker-press") return;
          if (sheet === "search") {
            show("");
            return;
          }
          const c = e.nativeEvent.coordinate;
          tap([c.longitude, c.latitude]);
        }}
        onLongPress={(e) => {
          const c = e.nativeEvent.coordinate;
          tap([c.longitude, c.latitude], undefined, true);
        }}
        onPoiClick={(e) => {
          const { coordinate: c, name } = e.nativeEvent;
          tap([c.longitude, c.latitude], name);
        }}
      >
        {groups.map((group) => {
          const { point, items } = group[0];
          const active = items.find((m) => m.id === highlight);
          return (
            <MemoryPin
              key={site(point)}
              group={group}
              likes={off.includes("Favorites") ? noLikes : likes}
              active={active}
              mark={marks[point.id]?.flags.find(
                (k) => !off.includes(k === "Favorite" ? "Favorites" : k),
              )}
              on={() => {
                if (group.length > 1) fit(group.map((s) => s.point));
                else if (items.length === 1) detail(items[0].id);
                else {
                  pin(allPlaces.find((p) => p.id === point.id) ?? point);
                  if (!visible(point, region!, 0.26)) center(point);
                }
              }}
            />
          );
        })}
        {marker?.lat != null && (
          <GuidePin key={marker.id} point={marker} on={() => snap(1)} />
        )}
        {origin && (
          <Marker
            coordinate={{ longitude: origin[0], latitude: origin[1] }}
            title="You"
            pinColor="#2162CE"
          />
        )}
      </MapView>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top,
          left: safe.left + 14,
          right: safe.right + 14,
          gap: 10,
          maxHeight: Math.max(180, available - 8),
        }}
      >
        {sheet === "search" ? (
          <MapSearch
            data={data}
            places={allPlaces}
            repo={repo}
            title={title}
            origin={origin}
            open={detail}
            pick={choose}
            close={() => show("")}
            nearby={() => {
              show("");
              void gps(true);
            }}
            categories={() => show("categories")}
          />
        ) : (
          <>
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                style={{
                  ...card,
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 6,
                }}
              >
                <Pressable
                  accessibilityRole="search"
                  onPress={() => show("search")}
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 9,
                    paddingLeft: 10,
                    minHeight: 48,
                  }}
                >
                  <Search size={19} color={t.sub} />
                  <Text
                    numberOfLines={1}
                    style={{ color: t.sub, fontSize: 15, flex: 1 }}
                  >
                    {width < 385
                      ? "Search places"
                      : "Search places or memories"}
                  </Text>
                </Pressable>
                <IconButton
                  icon={SlidersHorizontal}
                  active={active}
                  label="Memory Lens"
                  on={() => show("filters")}
                />
              </Animated.View>
              <View style={{ ...card, borderRadius: 16 }}>
                <IconButton
                  label="Saved Places"
                  icon={Bookmark}
                  on={() => {
                    Keyboard.dismiss();
                    show("saved");
                  }}
                />
              </View>
            </View>
            {slow && (
              <Notice
                text="Map unavailable. Your saved places are still here."
                retry={() => {
                  delay(false);
                  retry(attempt + 1);
                }}
              />
            )}
            {!!moved && !selected && (
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                style={{ ...card, alignSelf: "center" }}
              >
                <Pressable
                  onPress={() => search(group)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                  }}
                >
                  <Search color={t.link} size={16} />
                  <T>Search this area</T>
                </Pressable>
              </Animated.View>
            )}
            {!selected && outcome}
          </>
        )}
      </View>
      {sheet !== "search" && level < 2 && (
        <View
          style={{
            ...card,
            position: "absolute",
            right: safe.right + 14,
            top: top + (available < 380 ? 60 : 106),
            flexDirection: available < 380 ? "row" : "column",
          }}
        >
          <IconButton icon={LocateFixed} label="My location" on={() => gps()} />
          <IconButton
            icon={Layers}
            label="Map layers"
            on={() => show("layers")}
          />
          {!level && (
            <IconButton
              icon={Maximize2}
              label="Fit places"
              on={() => fit(sites.map((s) => s.point))}
            />
          )}
        </View>
      )}
      {sheet !== "search" && (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {empty && !level && (
            <View
              style={{
                ...card,
                position: "absolute",
                bottom: bottom + 66,
                left: 12,
                padding: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <TrailMascot size={36} expression="curious" />
              <T>Tap anywhere to remember a place.</T>
            </View>
          )}
          <Drawer
            label={label}
            height={drawer}
            level={level}
            snap={snap}
            bottom={bottom}
          >
            {selected ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1 }}>
                    {selected.source === "manual" &&
                    !places.some((p) => p.id === selected.id) ? (
                      <Greeting key={selected.id} />
                    ) : (
                      <T muted>
                        {[
                          selected.category,
                          selected.address || selected.city,
                          origin && distance(origin, selected),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </T>
                    )}
                  </View>
                  <IconButton icon={X} label="Close place" on={() => pin()} />
                </View>
                {selected.source === "manual" && !!address && (
                  <T muted>Near {address}</T>
                )}
                {selected.source === "manual" &&
                  !places.some((p) => p.id === selected.id) && (
                    <Field
                      label="Place name"
                      value={selected.name}
                      set={(name) => find({ ...selected, name })}
                    />
                  )}
                {!!bad && <Notice text={bad} error />}
                <Row>
                  <B
                    active
                    on={() => {
                      if (!selected.name.trim())
                        return warn("Name this pin first.");
                      add(selected);
                    }}
                  >
                    Add a memory
                  </B>
                  <IconButton
                    icon={Bookmark}
                    active={!!selected.saved}
                    label={
                      selected.saved ? "Remove bookmark" : "Bookmark this place"
                    }
                    on={() => bookmark(selected)}
                  />
                  {selected.lon !== null && (
                    <IconButton
                      icon={Navigation}
                      label="Directions"
                      on={() => {
                        const dest = selected.lat + "," + selected.lon;
                        Linking.openURL(
                          Platform.OS === "ios"
                            ? "https://maps.apple.com/?daddr=" + dest
                            : "https://www.google.com/maps/dir/?api=1&destination=" +
                                dest,
                        ).catch(() => {
                          show("");
                          toast("Directions unavailable", "error");
                        });
                      }}
                    />
                  )}
                </Row>

                {!!previous.length && (
                  <T>
                    {previous.length}{" "}
                    {previous.length === 1 ? "memory" : "memories"}
                    {dates.length
                      ? " · " +
                        readable(dates[0]) +
                        (dates[0] !== dates.at(-1)
                          ? " – " + readable(dates.at(-1)!)
                          : "")
                      : ""}
                  </T>
                )}
                {previous.map((m) => (
                  <Preview
                    key={m.id}
                    memory={m}
                    title={title(m)}
                    on={() => detail(m.id)}
                  />
                ))}
                <Row>
                  {(["Favorite", "Visited", "Lived"] as const).map((k) => (
                    <B
                      key={k}
                      active={marks[selected.id]?.flags.includes(k)}
                      on={() => tag(selected, k)}
                    >
                      {k === "Favorite"
                        ? "Favorite place"
                        : "Mark as " + k.toLowerCase()}
                    </B>
                  ))}
                </Row>
                {outcome}
                {selected.lat != null && (
                  <Action
                    icon={Search}
                    label="Find nearby places"
                    on={() =>
                      run({
                        mode: "nearby",
                        center: [selected.lon!, selected.lat!],
                        radius: 150,
                      })
                    }
                  />
                )}
                {!!hits.length && (
                  <>
                    <T>Possible matches</T>
                    {hits.map((p) => (
                      <Action
                        key={p.id}
                        label={p.name}
                        icon={MapPin}
                        detail={p.address || p.city}
                        on={() => choose(p)}
                      />
                    ))}
                  </>
                )}
                {(!!hits.length ||
                  !!address ||
                  selected.source === "geoapify") && <Credit />}
              </>
            ) : (
              <>
                {near ? (
                  <Row>
                    {[1, 2, 5, 10].map((n) => (
                      <B key={n} active={near === n} on={() => radius(n)}>
                        {n} km
                      </B>
                    ))}
                    <B on={() => radius(0)}>All places</B>
                  </Row>
                ) : (
                  <>
                    {level === 2 && (
                      <>
                        <SearchBar
                          label="Filter places"
                          value={query}
                          set={type}
                        />
                        <Row>
                          {["Recent", "Name", "Most memories"].map((x) => (
                            <B key={x} active={sort === x} on={() => order(x)}>
                              {x}
                            </B>
                          ))}
                          <B active={active} on={() => show("filters")}>
                            Memory Lens
                          </B>
                        </Row>
                      </>
                    )}
                    <Row>
                      <B on={() => gps(true)}>Nearby memories</B>
                      <IconButton
                        icon={Compass}
                        label="Nearby categories"
                        on={() => show("categories")}
                      />
                    </Row>
                  </>
                )}
                {!list.length && (
                  <T muted>
                    {near
                      ? "No memories in this radius."
                      : level === 1
                        ? "No places in view. Swipe up for all places."
                        : "No matching places."}
                  </T>
                )}
                {list.slice(0, limit).map(({ point: p, items }) =>
                  near ? (
                    items.map((m) => (
                      <Preview
                        key={m.id}
                        memory={m}
                        place={p}
                        title={title(m)}
                        on={() => detail(m.id)}
                      />
                    ))
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      key={site(p)}
                      onPress={() =>
                        choose(allPlaces.find((x) => x.id === p.id) ?? p)
                      }
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        paddingVertical: 6,
                      }}
                    >
                      {items[0] ? (
                        <Thumbnail key={items[0].id} memory={items[0]} />
                      ) : (
                        <MapPin color={t.link} />
                      )}
                      <View style={{ flex: 1 }}>
                        <T>{p.name}</T>
                        <T muted>
                          {[
                            p.city,
                            items.length === 1
                              ? "1 memory"
                              : items.length + " memories",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </T>
                      </View>
                      {!!p.saved && <Bookmark color={t.link} size={18} />}
                    </Pressable>
                  ),
                )}
                {list.length > limit && (
                  <B on={() => more(limit + 32)}>Show more places</B>
                )}
                {!!hits.length && <Credit />}
              </>
            )}
          </Drawer>
        </View>
      )}

      {!hidden && sheet === "filters" && (
        <Lens
          value={filter}
          apply={(f) => {
            apply(f);
            pin();
            set([]);
          }}
          memories={memories}
          collections={collections}
          close={() => show("")}
        />
      )}
      <SavedPlaces
        {...{
          repo,
          places: allPlaces,
          marks,
          refresh,
        }}
        distance={distanceFromUser}
        locate={async () => {
          const c = await locate();
          if (c) setOrigin(c);
          return !!c;
        }}
        visible={sheet === "saved" && !hidden}
        close={() => show("")}
        add={(p) => {
          show("");
          add(p);
        }}
        view={(p) => {
          highlightId(memories.find((m) => m.place === p.id)?.id || "");
          choose(p);
        }}
      />
      {sheet === "layers" && (
        <Sheet title="Map layers" close={() => show("")} flushBottom>
          {Object.entries(layerIcons).map(([name, Icon]) => (
            <Action
              key={name}
              icon={Icon}
              label={name}
              detail={off.includes(name) ? "Hidden" : "Visible"}
              on={() => {
                const next = off.includes(name)
                  ? off.filter((x) => x !== name)
                  : [...off, name];
                hide(next);
                repo.set("map.layers", JSON.stringify(next));
              }}
            />
          ))}
          <T>Map style</T>
          <Row>
            {(["standard", "satellite", "hybrid"] as const).map((x) => (
              <B
                key={x}
                active={style === x}
                on={() => {
                  changeStyle(x);
                  repo.set("map.style", x);
                }}
              >
                {x}
              </B>
            ))}
          </Row>
        </Sheet>
      )}
      {sheet === "categories" && (
        <Sheet title="Discover nearby" close={() => show("")}>
          <Row>
            {["", ...Object.keys(choices)].map((x) => (
              <B key={x} active={group === x} on={() => search(x)}>
                {x || "All"}
              </B>
            ))}
          </Row>
        </Sheet>
      )}
    </View>
  );
}
