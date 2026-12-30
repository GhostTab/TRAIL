import React, { useContext, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { CellRendererProps } from "@react-native/virtualized-lists";
import { Image } from "expo-image";
import Svg, { Path, Circle } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  useAnimatedReaction,
  withTiming,
  runOnJS,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";
import { MemoryCaption } from "./MemoryCaption";
import { photo, useT } from "./ui";
import type { Moment } from "./homeTrail";

type PathState = {
  scroll: SharedValue<number>;
  height: number;
  seen: Set<string>;
  positions: Map<string, number>;
  focus: (id: string, y: number) => void;
};
const RouteStroke = Animated.createAnimatedComponent(Path);
const Waypoint = Animated.createAnimatedComponent(Circle);
const Reveal = React.createContext<SharedValue<number> | null>(null);
export const PathContext = React.createContext<PathState | null>(null);
export function TrailCell({
  children,
  item,
  onLayout,
  style,
}: CellRendererProps<Moment>) {
  const { scroll, height, seen, positions, focus } = useContext(PathContext)!;
  const id = item.memory.id;
  const reduce = useReducedMotion();
  const top = useSharedValue(-1);
  const shown = useSharedValue(seen.has(id) || reduce ? 1 : 0);
  const marked = useSharedValue(false);
  const special =
    item.index > 0 && (Number(item.memory.rating) >= 4 || item.index % 9 === 0);
  function visit() {
    seen.add(id);
  }
  useAnimatedReaction(
    () => top.value - scroll.value,
    (y) => {
      if (top.value < 0 || y > height - 28 || y < -460) return;
      if (!shown.value) {
        shown.value = withTiming(1, { duration: 340 });
        runOnJS(visit)();
      }
      if (!marked.value && special && y > 48 && y < height * 0.53) {
        marked.value = true;
        runOnJS(focus)(id, top.value);
      }
    },
    [height, special, id],
  );
  const enter = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 9 }],
  }));
  return (
    <Animated.View
      style={[style, enter]}
      onLayout={(e) => {
        const y = e.nativeEvent.layout.y;
        positions.set(id, y);
        top.set(y);
        onLayout?.(e);
      }}
    >
      <Reveal.Provider value={shown}>{children}</Reveal.Provider>
    </Animated.View>
  );
}

function Photos({ ids }: { ids: string[] }) {
  const t = useT();
  const count = ids.length;
  const image = (id: string) => (
    <Image
      key={id}
      source={{ uri: photo(id).uri }}
      recyclingKey={id}
      contentFit="cover"
      cachePolicy="memory-disk"
      style={{ flex: 1, borderRadius: 5, backgroundColor: t.wash }}
    />
  );
  return (
    <View
      style={{
        flexDirection: "row",
        aspectRatio: 2,
        maxHeight: 190,
        gap: 2,
        alignSelf: "stretch",
      }}
    >
      <View
        style={{
          flex: count === 2 ? 1 : 1.5,
        }}
      >
        {image(ids[0])}
      </View>
      {count > 1 && (
        <View style={{ flex: 1, gap: 2 }}>{ids.slice(1, 3).map(image)}</View>
      )}
      {count > 3 && (
        <Text
          style={{
            position: "absolute",
            bottom: 10,
            right: 10,
            color: "white",
            fontWeight: "600",
            backgroundColor: "#091A36AD",
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 15,
          }}
        >
          +{count - 3}
        </Text>
      )}
    </View>
  );
}
export const TrailMoment = React.memo(function TrailMoment({
  row,
  location,
  open,
  last,
}: {
  row: Moment;
  location?: string;
  open: (id: string) => void;
  last: boolean;
}) {
  const { memory: m, separator } = row;
  const t = useT();
  const photos = React.useMemo(
    () => m.photos.filter((id) => photo(id).exists),
    [m.photos],
  );
  const progress = useContext(Reveal)!;
  const [height, measure] = useState(180);
  const waypoint = separator ? 10 : photos.length ? 20 : 13;
  const x = 23;
  const heading = m.title.trim() || location || m.category;
  const end = last ? waypoint : height;
  const length = end;
  const stroke = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }));
  const pulse = useAnimatedProps(() => ({
    r: 10 + 5 * Math.sin(Math.PI * progress.value),
    opacity: 0.45 + 0.55 * progress.value,
  }));
  return (
    <View
      onLayout={(e) => measure(e.nativeEvent.layout.height)}
      style={{ paddingLeft: 46, paddingRight: 20, paddingBottom: 20 }}
    >
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <Svg width={46} height={height}>
          <RouteStroke
            animatedProps={stroke}
            strokeDasharray={[length, length]}
            d={`M${x} 0 V${end}`}
            stroke={t.dark ? "#7BADFB80" : "#2162CE55"}
            strokeWidth={2}
            fill="none"
          />
          <Waypoint
            animatedProps={pulse}
            cx={x}
            cy={waypoint}
            fill="#60B5FF44"
          />
          <Circle
            cx={x}
            cy={waypoint}
            r={5.5}
            stroke={t.bg}
            strokeWidth={2}
            fill={t.dark ? "#9EC8FF" : t.accent}
          />
        </Svg>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => open(m.id)}
        style={({ pressed }) => ({ opacity: pressed ? 0.76 : 1 })}
      >
        {!!separator && (
          <Text
            style={{
              fontSize: 14,
              lineHeight: 20,
              fontWeight: "700",
              color: t.link,
              marginBottom: 7,
            }}
          >
            {separator}
          </Text>
        )}
        {!!photos.length && <Photos ids={photos} />}
        <View
          style={{
            marginTop: photos.length ? 7 : 0,
          }}
        >
          <MemoryCaption title={heading} location={location} />
          {!!m.notes.trim() && (
            <Text
              numberOfLines={photos.length ? 2 : 5}
              style={{
                marginTop: 5,
                fontSize: 14,
                lineHeight: 20,
                color: t.sub,
              }}
            >
              {m.notes.trim()}
            </Text>
          )}
        </View>
      </Pressable>
    </View>
  );
});
