import React, { useEffect, useState } from "react";
import { Keyboard, Pressable, View, Linking, Text } from "react-native";
import { Atlas } from "./Atlas";
import { locate } from "./locate";
import { randomUUID as uuid } from "expo-crypto";
import {
  geo,
  latest,
  apiKey,
  type Coord,
  type Request,
  type Result,
} from "./provider";
import type { Point } from "./store";
import { MapPin, LocateFixed } from "lucide-react-native";
import { B, T, Field, Row, useT } from "./ui";
import { Toolbar, SearchBar, IconButton, Notice } from "./kit";
export { Atlas } from "./Atlas";
export function Credit() {
  const t = useT();
  return (
    <Text
      accessibilityRole="link"
      style={{ color: t.sub, fontSize: 12, lineHeight: 18 }}
      onPress={() => Linking.openURL("https://www.geoapify.com/")}
    >
      Powered by Geoapify · © OpenStreetMap contributors, OpenAddresses,
      GeoNames
    </Text>
  );
}
export function resolvePoint(r: Result, places: Point[]): Point {
  return (
    places.find((x) => r.external && x.external === r.external) || {
      id: uuid(),
      source: "geoapify",
      name: r.name,
      city: r.city,
      address: r.address,
      category: r.category,
      lat: r.lat,
      lon: r.lon,
      external: r.external,
    }
  );
}
export const manual = (): Point => ({
  id: uuid(),
  name: "",
  city: "",
  lat: null,
  lon: null,
  external: "",
  source: "manual",
});
export function PlaceSearch({
  places,
  p,
  pin,
  editor = false,
  origin,
}: {
  places: Point[];
  p?: Point;
  pin: (p?: Point) => void;
  editor?: boolean;
  origin?: Coord;
}) {
  const t = useT();
  const [q, set] = useState(""),
    [center, bias] = useState<Coord>(),
    [results, show] = useState<Result[]>([]),
    [msg, say] = useState(""),
    [search] = useState(() => latest(geo()));
  useEffect(() => () => search.cancel(), [search]);
  function run(r: Request) {
    show([]);
    say("Searching…");
    search.run(r, (a, s) => {
      show(a);
      say(s);
    });
  }
  function change(text: string) {
    search.cancel();
    set(text);
    say("");
    show([]);
    if (text.trim().length >= 3 && apiKey)
      run({ mode: "search", center: center || origin, text });
  }
  function choose(x?: Point) {
    Keyboard.dismiss();
    change("");
    pin(x);
  }

  return (
    <>
      <Toolbar>
        <SearchBar
          label="Search places"
          value={q}
          set={change}
          submit={() => {
            if (q.trim().length >= 3)
              run({ mode: "full", center: center || origin, text: q });
          }}
          end={
            origin ? undefined : (
              <IconButton
                label="Discover nearby"
                icon={LocateFixed}
                on={async () => {
                  const c = await locate();
                  if (c) {
                    bias(c);
                    if (apiKey) run({ mode: "nearby", center: c });
                    else choose({ ...manual(), lon: c[0], lat: c[1] });
                  }
                }}
              />
            )
          }
        />
      </Toolbar>
      {q.length > 0 && q.trim().length < 3 && (
        <T muted size={13}>
          Enter at least three characters for live results.
        </T>
      )}
      {!apiKey && (
        <T>Live search needs a Geoapify key. Use a saved or custom place.</T>
      )}
      {!!q.trim() &&
        places
          .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()))
          .slice(0, 4)
          .map((x) => (
            <B key={x.id} on={() => choose(x)}>
              Saved · {x.name} {x.city}
            </B>
          ))}
      {!!msg && (
        <Notice
          text={msg}
          busy={msg === "Searching…"}
          retry={
            msg !== "Searching…" && q
              ? () => run({ mode: "full", text: q, center: center || origin })
              : undefined
          }
        />
      )}
      {results.map((r, i) => (
        <Pressable
          accessibilityRole="button"
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 14,
            backgroundColor: t.paper,
            borderRadius: 20,
          }}
          onPress={() => choose(resolvePoint(r, places))}
        >
          <MapPin color={t.dark ? "#A6C4FF" : "#215FCE"} size={20} />
          <View style={{ flex: 1, gap: 4 }}>
            <T>{r.name}</T>
            <T size={13} muted>
              {[
                r.category,
                r.address,
                r.distance != null ? Math.round(r.distance) + " m" : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </T>
          </View>
        </Pressable>
      ))}
      {(!!results.length || p?.source === "geoapify") && <Credit />}
      {(editor || center) && (
        <Row>
          {editor && (
            <B on={() => choose({ ...manual(), name: q })}>Custom place</B>
          )}
          {center && (
            <B
              on={() => {
                bias(undefined);
                search.cancel();
                show([]);
                say("");
                set("");
              }}
            >
              Worldwide
            </B>
          )}
        </Row>
      )}
    </>
  );
}
export function LocationPicker({
  places,
  p,
  pin,
}: {
  places: Point[];
  p?: Point;
  pin: (p?: Point) => void;
}) {
  const [lookupResults, results] = useState<Result[]>([]),
    [info, status] = useState(""),
    [client] = useState(() => latest(geo()));
  useEffect(() => () => client.cancel(), [client]);
  function lookup(mode: "nearby" | "reverse") {
    if (!p || p.lon === null) return;
    results([]);
    status("Searching…");
    client.run({ mode, center: [p.lon, p.lat!] }, (a, s) => {
      results(a);
      status(s);
    });
  }
  const saved = p && places.some((x) => x.id === p.id);
  function move([lon, lat]: Coord, name?: string, long?: boolean) {
    client.cancel();
    results([]);
    status("");
    if (!long && apiKey) {
      status("Finding address…");
      client.run({ mode: "reverse", center: [lon, lat] }, (a, s) => {
        results(a);
        status(s);
      });
    }
    pin({
      ...manual(),
      name: name || (p?.source === "manual" ? p.name : ""),
      lon,
      lat,
    });
  }
  return (
    <>
      <PlaceSearch
        places={places}
        p={p}
        pin={(x) => {
          client.cancel();
          results([]);
          status("");
          pin(x);
        }}
        editor
      />
      {p && (
        <>
          {saved ? (
            <T>{p.name} · Saved place</T>
          ) : (
            <>
              <Field
                label="Confirm place name"
                value={p.name}
                set={(name) => pin({ ...p, name })}
              />
              <Field
                label="City · optional"
                value={p.city}
                set={(city) => pin({ ...p, city })}
              />
            </>
          )}
          <B on={() => pin()}>Remove place</B>
        </>
      )}
      <T muted>Tap for an address or hold to drop a pin.</T>
      <Atlas points={p ? [p] : []} drop={move} />
      {apiKey && p && p.lon !== null && (
        <Row>
          {(["nearby", "reverse"] as const).map((mode) => (
            <B key={mode} on={() => lookup(mode)}>
              {mode === "nearby" ? "Around pin" : "Identify pin"}
            </B>
          ))}
        </Row>
      )}
      {!!info && <T>{info}</T>}
      {lookupResults.map((r, i) => (
        <B
          key={i}
          on={() => {
            pin(resolvePoint(r, places));
            results([]);
          }}
        >
          {r.name} · {r.address}
        </B>
      ))}
      {!!lookupResults.length && <Credit />}
    </>
  );
}
