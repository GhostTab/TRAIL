import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";
import {
  Bookmark,
  MapPin,
  Coffee,
  Music,
  Utensils,
  Mountain,
  Landmark,
  LocateFixed,
  Maximize2,
} from "lucide-react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { locate } from "./locate";
import { Image } from "expo-image";
import { photo, useT } from "./ui";
import { IconButton, Material, Notice } from "./kit";
import type { Coord } from "./provider";
import type { Memory, Point } from "./store";
const coord = (p: Point) => ({ latitude: p.lat!, longitude: p.lon! });
const initial: Region = {
  latitude: 16,
  longitude: 0,
  latitudeDelta: 110,
  longitudeDelta: 140,
};
export type Hit = (c: Coord, name?: string, long?: boolean) => void;
type Props = {
  points: Point[];
  select?: (p: Point) => void;
  drop?: Hit;
  big?: boolean;
  home?: Point;
  preview?: boolean;
  selected?: Point;
  area?: (r: Region) => void;
  located?: (c: Coord) => void;
  memories?: Memory[];
  visits?: Record<string, string>;
};

function PhotoPin({
  point,
  ids,
  active = false,
  on,
}: {
  point: Point;
  ids: string[];
  active?: boolean;
  on: () => void;
}) {
  const marker = useRef<React.ElementRef<typeof Marker>>(null);
  const [failed, skip] = useState<string[]>([]);
  const id = useMemo(
    () => ids.find((x) => !failed.includes(x) && photo(x).exists),
    [ids, failed],
  );
  const [loaded, mark] = useState("");
  return (
    <Marker
      ref={marker}
      coordinate={coord(point)}
      accessibilityLabel={point.name}
      zIndex={active ? 10 : 2}
      tracksViewChanges={!!id && loaded !== id}
      onPress={(e) => {
        e.stopPropagation();
        on();
      }}
    >
      <View collapsable={false} style={{ alignItems: "center" }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 15,
            backgroundColor: "#215FD1",
            borderWidth: 3,
            borderColor: active ? "#29C6ED" : "white",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MapPin color="white" size={17} />
          {id && (
            <Image
              key={id}
              source={photo(id).uri}
              style={{
                position: "absolute",
                width: 40,
                height: 40,
                borderRadius: 12,
              }}
              contentFit="cover"
              onError={() => skip((prev) => [...prev, id])}
              onDisplay={() => {
                mark(id);
                requestAnimationFrame(() => marker.current?.redraw());
              }}
            />
          )}
        </View>
        <View
          style={{
            width: 10,
            height: 10,
            marginTop: -6,
            marginBottom: 3,
            backgroundColor: active ? "#29C6ED" : "white",
            transform: [{ rotate: "45deg" }],
            zIndex: -1,
          }}
        />
      </View>
    </Marker>
  );
}
export function Atlas({
  points,
  select,
  drop,
  big = false,
  home,
  preview = false,
  selected,
  area,
  located,
  memories,
  visits = {},
}: Props) {
  const ref = useRef<MapView>(null),
    t = useT(),
    safe = useSafeAreaInsets(),
    reduce = useReducedMotion(),
    { width } = useWindowDimensions();
  const [ready, setReady] = useState(false),
    [slow, delay] = useState(false),
    [attempt, retry] = useState(0);
  const [region, setRegion] = useState(initial),
    [gps, position] = useState<Coord>();
  const [settled, track] = useState("");
  const covers = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const m of memories ?? []) {
      if (!m.place || !m.photos.length) continue;
      const ids = result.get(m.place) ?? [];
      ids.push(...m.photos);
      result.set(m.place, ids);
    }
    return result;
  }, [memories]);
  const selectedPhotos = selected && covers.get(selected.id);
  const markerKey = [
    selected?.id,
    region.longitudeDelta,
    ...points.map((p) => p.id + visits[p.id] + p.saved),
  ].join(",");
  const tracking = settled !== markerKey;
  useEffect(() => {
    const timer = setTimeout(() => track(markerKey), 650);
    return () => clearTimeout(timer);
  }, [markerKey]);
  const pins = points.filter((p) => p.lon !== null && p.lat !== null);
  const selectedId = selected?.id;
  const center =
    selected?.lat != null
      ? selected
      : big && home
        ? home
        : !big && pins.length === 1
          ? pins[0]
          : undefined;
  const duration = reduce ? 0 : 440;
  function fit() {
    if (pins.length > 1)
      ref.current?.fitToCoordinates(pins.map(coord), {
        edgePadding: { top: 46, left: 42, right: 42, bottom: 44 },
        animated: !reduce,
      });
    else if (pins.length)
      ref.current?.animateToRegion(
        { ...coord(pins[0]), latitudeDelta: 0.008, longitudeDelta: 0.008 },
        duration,
      );
  }
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => delay(true), 12000);
    return () => clearTimeout(timer);
  }, [ready, attempt]);
  const lat = center?.lat,
    lon = center?.lon,
    kind = center?.category;
  useEffect(() => {
    if (!ready || lat == null || lon == null) return;
    const span =
      kind === "country"
        ? 12
        : kind === "city"
          ? 0.11
          : kind === "state"
            ? 2
            : kind === "street"
              ? 0.019
              : 0.005;
    ref.current?.animateToRegion(
      {
        latitude: lat,
        longitude: lon,
        latitudeDelta: span,
        longitudeDelta: span,
      },
      duration,
    );
  }, [ready, lat, lon, duration, kind]);
  const groups = useMemo(() => {
    const cells = new Map<string, Point[]>(),
      scale = Math.max(0.00001, (region.longitudeDelta * 48) / width);
    for (const p of points) {
      if (p.lat === null || p.lon === null || p.id === selectedId) continue;
      const key =
        scale < 0.00022
          ? p.id
          : Math.round(p.lat / scale) + ":" + Math.round(p.lon / scale);
      const a = cells.get(key) || [];
      a.push(p);
      cells.set(key, a);
    }
    return [...cells.values()];
  }, [points, region.longitudeDelta, width, selectedId]);
  const start = center
    ? { ...coord(center), latitudeDelta: 0.01, longitudeDelta: 0.01 }
    : initial;
  return (
    <View
      style={
        big
          ? StyleSheet.absoluteFill
          : {
              height: preview ? 168 : 218,
              borderRadius: 16,
              overflow: "hidden",
            }
      }
    >
      <MapView
        key={attempt}
        ref={ref}
        style={StyleSheet.absoluteFill}
        initialRegion={start}
        userInterfaceStyle={t.dark ? "dark" : "light"}
        toolbarEnabled={false}
        scrollEnabled={!preview}
        rotateEnabled={!preview}
        zoomEnabled={!preview}
        pitchEnabled={!preview}
        poiClickEnabled
        mapPadding={
          big
            ? {
                top: safe.top + 116,
                right: 0,
                left: 0,
                bottom: 120 + safe.bottom,
              }
            : undefined
        }
        onMapReady={() => {
          setReady(true);
          delay(false);
          if (!center) fit();
        }}
        onRegionChangeComplete={(r) => {
          setRegion(r);
          area?.(r);
        }}
        onPress={(e) => {
          if (e.nativeEvent.action === "marker-press") return;
          const c = e.nativeEvent.coordinate;
          drop?.([c.longitude, c.latitude]);
        }}
        onLongPress={(e) => {
          const c = e.nativeEvent.coordinate;
          drop?.([c.longitude, c.latitude], undefined, true);
        }}
        onPoiClick={(e) => {
          const { coordinate: c, name } = e.nativeEvent;
          drop?.([c.longitude, c.latitude], name);
        }}
      >
        {groups.map((group) => {
          const p = group[0],
            cat = visits[p.id],
            many = group.length > 1;
          const ids = covers.get(p.id);
          if (!many && ids)
            return (
              <PhotoPin
                key={p.id + ids[0]}
                point={p}
                ids={ids}
                on={() => select?.(p)}
              />
            );
          const Icon =
            cat === "Café"
              ? Coffee
              : cat === "Concert"
                ? Music
                : cat === "Restaurant"
                  ? Utensils
                  : cat === "Adventure"
                    ? Mountain
                    : cat === "Museum"
                      ? Landmark
                      : cat
                        ? MapPin
                        : p.saved
                          ? Bookmark
                          : MapPin;
          return (
            <Marker
              key={p.id + group.length + cat + p.saved}
              coordinate={coord(p)}
              accessibilityLabel={many ? group.length + " places" : p.name}
              tracksViewChanges={tracking}
              onPress={(e) => {
                e.stopPropagation();
                if (many)
                  ref.current?.animateToRegion(
                    {
                      ...coord(p),
                      latitudeDelta: region.latitudeDelta / 4,
                      longitudeDelta: region.longitudeDelta / 4,
                    },
                    duration,
                  );
                else select?.(p);
              }}
            >
              <View
                style={{
                  padding: 8,
                  borderRadius: 24,
                  backgroundColor: many
                    ? "#132C58"
                    : cat
                      ? "#215FD1"
                      : p.saved
                        ? "#8052BD"
                        : "#387866",
                  borderColor: "white",
                  borderWidth: 2,
                }}
              >
                {many ? (
                  <Text style={{ color: "white", fontWeight: "700" }}>
                    {group.length}
                  </Text>
                ) : (
                  <Icon color="white" size={17} />
                )}
              </View>
            </Marker>
          );
        })}
        {selected?.lat != null && selectedPhotos && (
          <PhotoPin
            key={"active" + selected.id + selectedPhotos[0]}
            active
            point={selected}
            ids={selectedPhotos}
            on={() => select?.(selected)}
          />
        )}
        {selected?.lat != null && !selectedPhotos && (
          <Marker
            coordinate={coord(selected)}
            pinColor="#E15743"
            onPress={() => select?.(selected)}
          />
        )}
        {gps && (
          <Marker
            coordinate={{ latitude: gps[1], longitude: gps[0] }}
            pinColor="#10869D"
            title="You"
          />
        )}
      </MapView>
      {big && (
        <View style={{ position: "absolute", right: 14, top: safe.top + 152 }}>
          <Material>
            <IconButton
              label="My location"
              icon={LocateFixed}
              on={async () => {
                const c = await locate();
                if (c) {
                  position(c);
                  located?.(c);
                  ref.current?.animateToRegion(
                    {
                      longitude: c[0],
                      latitude: c[1],
                      longitudeDelta: 0.012,
                      latitudeDelta: 0.012,
                    },
                    duration,
                  );
                }
              }}
            />
            <IconButton label="Fit places" icon={Maximize2} on={fit} />
          </Material>
        </View>
      )}
      {slow && (
        <View
          style={{
            position: "absolute",
            top: big ? safe.top + 170 : 10,
            left: 12,
            right: 12,
          }}
        >
          <Notice
            text="Map unavailable. Your saved places are still here."
            retry={() => {
              delay(false);
              retry(attempt + 1);
            }}
          />
        </View>
      )}
    </View>
  );
}
