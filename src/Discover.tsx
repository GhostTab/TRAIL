import { trailStops } from "./trailStops";
import { TrailPlayback } from "./TrailPlayback";
import React, { useEffect, useState } from "react";
import {
  View,
  Linking,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MapPin,
  List,
  Bookmark,
  SlidersHorizontal,
  Navigation,
  Compass,
  ChevronUp,
  X,
  Search,
} from "lucide-react-native";
import type { Region } from "react-native-maps";
import { Atlas, PlaceSearch, manual, resolvePoint, Credit } from "./maps";
import { type Coord, type Request, geo, latest } from "./provider";
import { B, Field, T, Row, useT } from "./ui";
import {
  Action,
  Card,
  IconButton,
  Sheet,
  Notice,
  Toolbar,
  Segments,
  Material,
  Empty,
  toast,
} from "./kit";
import { all, filtered, FilterSheet } from "./Library";
import type { repository, Memory, Point } from "./store";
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
function distance(a: Coord, p: Point) {
  if (p.lat == null || p.lon == null) return "";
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
  return d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km";
}
export function Discover({
  trailId,
  setTrailId,
  repo,
  data,
  refresh,
  found,
  find,
  add,
  open,
  title,
}: {
  trailId: string | null;
  setTrailId: (id: string | null) => void;
  repo: Repo;
  data: ReturnType<Repo["read"]>;
  refresh: () => void;
  found?: Point;
  find: (p?: Point) => void;
  add: (p: Point) => void;
  open: (id: string) => void;
  title: (v: Memory) => string;
}) {
  const { places, memories, collections } = data,
    t = useT(),
    safe = useSafeAreaInsets();
  const [sheet, show] = useState(""),
    [filter, apply] = useState(all),
    [region, area] = useState<Region>(),
    [origin, locate] = useState<Coord>(),
    [hits, set] = useState<Point[]>([]),
    [status, say] = useState(""),
    [client] = useState(() => latest(geo())),
    [group, select] = useState(""),
    [last, request] = useState<Request>(),
    [bad, warn] = useState("");
  useEffect(() => () => client.cancel(), [client]);
  const active = Object.values(filter).some(Boolean);
  const matching = React.useMemo(
    () => memories.filter((v) => v.place && filtered(v, filter)),
    [memories, filter],
  );
  const stops = React.useMemo(
    () => trailStops(matching, places),
    [matching, places],
  );
  const dated = React.useMemo(
    () => stops.filter((s) => s.memory.date),
    [stops],
  );
  const trail = trailId !== null;
  const visits = Object.fromEntries(
    matching
      .slice()
      .reverse()
      .map((v) => [v.place, v.category]),
  );
  const saved = places.filter((p) => visits[p.id] || (!active && p.saved));
  const selected = found && (places.find((x) => x.id === found.id) || found);
  const previous = memories.filter((m) => m.place === selected?.id);
  const pin = (p?: Point) => {
    client.cancel();
    say("");
    warn("");
    find(p);
    show("");
  };
  function run(r: Request) {
    request(r);
    say("Searching…");
    set([]);
    client.run(r, (rows, msg) => {
      set(rows.map((x) => resolvePoint(x, places)));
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
    pin({ ...manual(), name: name || "", lon: c[0], lat: c[1] });
    set([]);
    show("place");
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
  const results = hits.map((x) => (
    <Action
      key={x.id}
      icon={MapPin}
      label={x.name}
      detail={x.address || x.city}
      on={() => {
        pin(x);
        set([]);
        show("place");
      }}
    />
  ));
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {trail ? (
        <TrailPlayback
          stops={dated}
          startId={trailId ?? ""}
          open={(id) => {
            setTrailId(id);
            open(id);
          }}
          title={title}
          filtered={active}
        />
      ) : (
        <Atlas
          big
          home={stops[stops.length - 1]?.place}
          memories={matching}
          visits={visits}
          points={[
            ...new Map([...saved, ...hits].map((p) => [p.id, p])).values(),
          ]}
          selected={selected}
          area={area}
          located={(c) => {
            locate(c);
            pin();
          }}
          select={(x) => {
            pin(x);
            show("place");
          }}
          drop={tap}
        />
      )}
      <View
        style={{
          position: "absolute",
          top: safe.top + 6,
          width: 200,
          alignSelf: "center",
        }}
      >
        <Material>
          <Segments
            items={[{ label: "Map" }, { label: "Trail" }]}
            index={trail ? 1 : 0}
            on={(i) => {
              if (!!i === trail) return;
              setTrailId(i ? "" : null);
              client.cancel();
            }}
          />
        </Material>
      </View>
      {!trail && (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            top: safe.top + 62,
            maxHeight: "60%",
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 6 }}
          >
            <PlaceSearch
              places={places}
              origin={origin}
              pin={(x) => {
                set([]);
                pin(x);
              }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
      {!trail && (
        <View
          style={{
            position: "absolute",
            bottom: safe.bottom + 92,
            left: 14,
            right: 14,
            gap: 8,
          }}
        >
          {!selected && outcome}
          {selected ? (
            <Material>
              <View style={{ padding: 12, gap: 6 }}>
                <HeaderRow
                  p={selected}
                  expand={() => show("place")}
                  close={() => pin()}
                />
                <Row>
                  <B
                    active
                    on={() =>
                      selected.name.trim() ? add(selected) : show("place")
                    }
                  >
                    Add experience
                  </B>
                  <IconButton
                    icon={Bookmark}
                    active={!!selected.saved}
                    label={selected.saved ? "Remove bookmark" : "Save place"}
                    on={() =>
                      selected.name.trim() ? bookmark(selected) : show("place")
                    }
                  />
                </Row>
              </View>
            </Material>
          ) : (
            <Toolbar>
              <IconButton
                icon={SlidersHorizontal}
                active={active}
                label="Filter map"
                on={() => show("filters")}
              />
              <View style={{ flex: 1 }}>
                <B on={() => search(group)}>Search this area</B>
              </View>
              <IconButton
                icon={Compass}
                label="Nearby categories"
                on={() => show("nearby")}
              />
              <IconButton
                icon={List}
                label="Places list"
                on={() => show("list")}
              />
            </Toolbar>
          )}
        </View>
      )}
      {sheet === "filters" && (
        <FilterSheet
          value={filter}
          apply={(v) => {
            apply(v);
            set([]);
          }}
          memories={memories}
          collections={collections}
          close={() => show("")}
        />
      )}
      {sheet === "nearby" && (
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
      {sheet === "list" && (
        <Sheet title="Places" close={() => show("")}>
          {results}
          {!!hits.length && <Credit />}
          {!saved.length && !hits.length && (
            <Empty
              title="No places in this view"
              detail="Search for a place or hold the map to drop a pin."
            />
          )}
          {saved.map((p) => (
            <Action
              key={p.id}
              icon={p.saved ? Bookmark : MapPin}
              label={p.name}
              detail={p.city}
              on={() => {
                pin(p);
                show("place");
              }}
            />
          ))}
        </Sheet>
      )}
      {selected && sheet === "place" && (
        <Sheet title={selected.name || "Dropped pin"} close={() => show("")}>
          {selected.source === "manual" &&
            !places.some((x) => x.id === selected.id) && (
              <Field
                label="Place name"
                value={selected.name}
                set={(name) => find({ ...selected, name })}
              />
            )}
          {!!bad && <Notice text={bad} error />}
          {!!(
            selected.category ||
            selected.address ||
            selected.city ||
            origin
          ) && (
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
          <Row>
            <B
              active
              on={() => {
                if (!selected.name.trim()) return warn("Name this pin first.");
                show("");
                add(selected);
              }}
            >
              Add experience
            </B>
            <IconButton
              icon={Bookmark}
              active={!!selected.saved}
              label={selected.saved ? "Remove bookmark" : "Save place"}
              on={() => {
                bookmark(selected);
                if (selected.name.trim()) show("");
              }}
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
          {previous.map((m) => (
            <Card
              list
              key={m.id}
              m={m}
              title={title(m)}
              on={() => {
                show("");
                open(m.id);
              }}
            />
          ))}
          {outcome}
          {selected.lon !== null && (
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
              <T size={19}>Possible matches</T>
              {results}
            </>
          )}
          {(!!hits.length || selected.source === "geoapify") && <Credit />}
        </Sheet>
      )}
    </View>
  );
}
function HeaderRow({
  p,
  expand,
  close,
}: {
  p: Point;
  expand: () => void;
  close: () => void;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ flex: 1 }}>
        <Action
          icon={ChevronUp}
          label={p.name || "Dropped pin"}
          detail={p.city}
          on={expand}
        />
      </View>
      <IconButton icon={X} label="Close place" on={close} />
    </View>
  );
}
