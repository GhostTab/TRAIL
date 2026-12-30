import React, { useEffect, useRef, useState } from "react";
import { View, Text } from "react-native";
import { Marker } from "react-native-maps";
import { Image } from "expo-image";
import {
  Coffee,
  Music,
  MapPin,
  Bookmark,
  Heart,
  House,
  Utensils,
  Mountain,
  Landmark,
  Flag,
} from "lucide-react-native";
import Animated, { Keyframe, useReducedMotion } from "react-native-reanimated";
import { TrailMascot } from "./TrailMascot";
import { photo } from "./ui";
import { coord, type Site } from "./mapModel";
import type { Point, Memory } from "./store";

const blue = "#2162CE";
export function Thumbnail({
  memory,
  size = 46,
  loaded,
}: {
  memory: Memory;
  size?: number;
  loaded?: () => void;
}) {
  const [index, next] = useState(0);
  const id = memory.photos[index];
  const Icon =
    (
      {
        Restaurant: Utensils,
        Café: Coffee,
        Concert: Music,
        Adventure: Mountain,
        Museum: Landmark,
      } as Record<string, typeof MapPin>
    )[memory.category] ?? MapPin;
  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: blue,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Icon color="white" size={20} />
      {id && (
        <Image
          key={id}
          source={photo(id).uri}
          cachePolicy="memory-disk"
          contentFit="cover"
          style={{ position: "absolute", width: size, height: size }}
          onDisplay={loaded}
          onError={() => {
            next(index + 1);
            loaded?.();
          }}
        />
      )}
    </View>
  );
}
export const MemoryPin = React.memo(function MemoryPin({
  group,
  active,
  likes,
  mark,
  on,
}: {
  group: Site[];
  active?: Memory;
  likes: Set<string>;
  mark?: string;
  on: () => void;
}) {
  const marker = useRef<React.ElementRef<typeof Marker>>(null);
  const many = group.length > 1,
    p = group[0].point;
  const items = group.flatMap((s) => s.items);
  const count = items.length || group.length;
  const cover = active ?? items.find((m) => m.photos.length) ?? items[0];
  const second = items.find((m) => m !== cover && m.photos.length);
  const Icon =
    mark === "Favorite"
      ? Heart
      : mark === "Lived"
        ? House
        : p.saved
          ? Bookmark
          : p.category === "country"
            ? Flag
            : MapPin;
  const redraw = () => requestAnimationFrame(() => marker.current?.redraw());
  useEffect(() => {
    const timer = setTimeout(() => marker.current?.redraw(), 240);
    return () => clearTimeout(timer);
  }, [active, group, likes, mark]);
  const stroke = active ? blue : "white";
  return (
    <Marker
      ref={marker}
      coordinate={coord(p)}
      tracksViewChanges={false}
      zIndex={active ? 8 : cover ? 3 : 1}
      accessibilityLabel={
        p.name +
        ", " +
        (many ? "Zoom into " + group.length + " places" : count + " memories")
      }
      onPress={(e) => {
        e.stopPropagation();
        on();
      }}
    >
      <View
        collapsable={false}
        style={{
          paddingHorizontal: 8,
          paddingTop: 12,
          paddingBottom: 4,
          alignItems: "center",
        }}
      >
        {!many && second && (
          <View
            style={{
              position: "absolute",
              top: 6,
              left: 14,
              transform: [{ rotate: "9deg" }],
              padding: 2,
              borderRadius: 14,
              backgroundColor: "white",
            }}
          >
            <Thumbnail key={second.id} memory={second} loaded={redraw} />
          </View>
        )}
        <View
          style={{
            position: "absolute",
            bottom: 2,
            width: 11,
            height: 11,
            backgroundColor: stroke,
            transform: [{ rotate: "45deg" }],
          }}
        />
        <View
          style={{
            padding: cover ? 2 : 7,
            borderRadius: many ? 24 : 15,
            backgroundColor: cover ? stroke : p.saved ? "#7851AD" : blue,
            boxShadow: "0 2px 5px #00000030",
          }}
        >
          {cover ? (
            <Thumbnail
              key={cover.id}
              memory={cover}
              size={active ? 52 : many ? 38 : 46}
              loaded={redraw}
            />
          ) : (
            <Icon color="white" size={16} />
          )}
        </View>
        {cover && !many && (mark || p.saved || p.category === "country") && (
          <View
            style={{
              position: "absolute",
              right: 8,
              bottom: 7,
              padding: 2,
              borderRadius: 10,
              backgroundColor: "white",
            }}
          >
            <Icon color={blue} size={12} />
          </View>
        )}
        {cover && likes.has(cover.id) && (
          <View
            style={{
              position: "absolute",
              bottom: 7,
              left: 10,
              backgroundColor: "white",
              borderRadius: 12,
              padding: 2,
            }}
          >
            <Heart size={12} fill="#D34260" color="#D34260" />
          </View>
        )}
        {(many || count > 1) && (
          <Text
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              color: "white",
              fontWeight: "700",
              fontSize: 12,
              backgroundColor: many ? "#183459" : blue,
              paddingHorizontal: 6,
              paddingVertical: 3,
              borderRadius: 12,
            }}
          >
            {many ? "＋ " : ""}
            {count}
          </Text>
        )}
      </View>
    </Marker>
  );
});
const drop = new Keyframe({
  0: { transform: [{ translateY: -34 }, { scaleY: 1 }] },
  55: { transform: [{ translateY: 0 }, { scaleY: 0.84 }] },
  78: { transform: [{ translateY: -4 }, { scaleY: 1.06 }] },
  100: { transform: [{ translateY: 0 }, { scaleY: 1 }] },
}).duration(610);
const ring = new Keyframe({
  0: { opacity: 0.45, transform: [{ scale: 0.2 }] },
  100: { opacity: 0, transform: [{ scale: 1.4 }] },
})
  .delay(310)
  .duration(520);
export function GuidePin({ point, on }: { point: Point; on: () => void }) {
  const reduce = useReducedMotion();
  const [settled, set] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => set(point.id), 2400);
    return () => clearTimeout(timer);
  }, [point.id]);
  return (
    <Marker
      coordinate={coord(point)}
      anchor={{ x: 0.5, y: 0.91 }}
      tracksViewChanges={settled !== point.id}
      zIndex={12}
      onPress={(e) => {
        e.stopPropagation();
        on();
      }}
    >
      <View
        collapsable={false}
        style={{
          height: 92,
          width: 76,
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: 8,
        }}
      >
        {!reduce && (
          <Animated.View
            entering={ring}
            style={{
              position: "absolute",
              bottom: 1,
              width: 52,
              height: 15,
              borderRadius: 30,
              backgroundColor: blue,
            }}
          />
        )}
        <Animated.View entering={reduce ? undefined : drop}>
          <TrailMascot size={48} expression="curious" interactive={false} />
        </Animated.View>
      </View>
    </Marker>
  );
}
