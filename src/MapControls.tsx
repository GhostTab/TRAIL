import React, { useState, useEffect } from "react";
import { View, Pressable, Text, PanResponder, ScrollView } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import { ChevronUp, ChevronDown } from "lucide-react-native";
import { B, T, Row, useT } from "./ui";
import { Sheet, Notice } from "./kit";
import { TrailDialogue } from "./TrailDialogue";
import { validDate } from "./mapModel";
import { DateRangePicker } from "./DatePicker";
import { localDate } from "./dateSelection";
import type { Memory } from "./store";

export function Greeting() {
  const [talk, speak] = useState(true),
    beat = useSharedValue(0);
  const finish = React.useCallback(() => speak(false), []);
  return (
    <TrailDialogue
      compact
      intro=""
      question="Something worth remembering here?"
      speaking={talk}
      finish={finish}
      speechBeat={beat}
    />
  );
}
export const surface = { borderRadius: 22, boxShadow: "0 3px 12px #10243B1A" };
export function Drawer({
  height,
  level,
  snap,
  children,
  label,
  bottom,
}: {
  height: number;
  level: number;
  snap: (n: number) => void;
  children: React.ReactNode;
  label: string;
  bottom: number;
}) {
  const t = useT(),
    reduce = useReducedMotion(),
    h = useSharedValue(height);
  useEffect(() => {
    h.set(
      reduce
        ? height
        : withSpring(height, {
            damping: 25,
            stiffness: 230,
            overshootClamping: true,
          }),
    );
  }, [height, h, reduce]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  const drag = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5,
        onPanResponderMove: (_, g) =>
          h.set(
            Math.max(
              56,
              Math.min(height - g.dy, level === 2 ? height : height + 240),
            ),
          ),
        onPanResponderRelease: (_, g) => {
          const delta = g.dy + g.vy * 65;
          const target = Math.max(
            0,
            Math.min(
              2,
              level + (Math.abs(delta) < 35 ? 0 : delta > 0 ? -1 : 1),
            ),
          );
          if (target === level) h.set(withTiming(height));
          snap(target);
        },
        onPanResponderTerminate: () => h.set(withTiming(height)),
      }),
    [height, h, level, snap],
  );
  return (
    <Animated.View
      style={[
        {
          ...surface,
          position: "absolute",
          left: 12,
          right: 12,
          bottom,
          backgroundColor: t.paper.slice(0, 7),
          overflow: "hidden",
        },
        style,
      ]}
    >
      <View {...drag.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => snap((level + 1) % 3)}
          style={{
            height: 56,
            paddingHorizontal: 18,
            justifyContent: "center",
            gap: 6,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              backgroundColor: t.line,
              width: 38,
              height: 4,
              borderRadius: 4,
            }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text
              numberOfLines={1}
              style={{ color: t.ink, fontWeight: "700", fontSize: 16, flex: 1 }}
            >
              {label}
            </Text>
            {level === 2 ? (
              <ChevronDown size={18} color={t.sub} />
            ) : (
              <ChevronUp size={18} color={t.sub} />
            )}
          </View>
        </Pressable>
      </View>
      {!!level && (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: 18,
            gap: 6,
          }}
        >
          {children}
        </ScrollView>
      )}
    </Animated.View>
  );
}
export const clear = {
  date: "",
  cat: "",
  album: "",
  favorites: false,
  from: "",
  to: "",
};
export function Lens({
  value,
  apply,
  memories,
  collections,
  close,
}: {
  value: typeof clear;
  apply: (v: typeof clear) => void;
  memories: Memory[];
  collections: { id: string; name: string }[];
  close: () => void;
}) {
  const [f, set] = useState(value);
  const today = localDate();
  const invalid =
    !validDate(f.from) ||
    !validDate(f.to) ||
    !!(f.to && f.from.slice(0, f.to.length) > f.to);
  return (
    <Sheet title="Memory Lens" close={close}>
      <T>Time</T>
      <Row>
        {[
          "All time",
          "Today",
          "This month",
          "This year",
          ...new Set(
            memories
              .map((m) => m.date.slice(0, 4))
              .filter((y) => y && y !== today.slice(0, 4)),
          ),
        ].map((name, i) => {
          const date =
            ["", today, today.slice(0, 7), today.slice(0, 4)][i] ?? name;
          return (
            <B
              key={name}
              active={f.date === date && !f.from && !f.to}
              on={() => set({ ...f, date, from: "", to: "" })}
            >
              {name}
            </B>
          );
        })}
      </Row>
      <DateRangePicker
        label="Custom range"
        from={f.from}
        to={f.to}
        set={(v) => set({ ...f, ...v, date: "" })}
      />
      {invalid && (
        <Notice error text="Enter valid dates in chronological order." />
      )}
      <T>Experiences</T>
      <Row>
        <B
          active={f.favorites}
          on={() => set({ ...f, favorites: !f.favorites })}
        >
          Favorites
        </B>
        {[...new Set(memories.map((m) => m.category))].map((cat) => (
          <B
            key={cat}
            active={f.cat === cat}
            on={() => set({ ...f, cat: f.cat === cat ? "" : cat })}
          >
            {cat}
          </B>
        ))}
      </Row>
      {!!collections.length && (
        <>
          <T>Collections</T>
          <Row>
            {collections.map((c) => (
              <B
                key={c.id}
                active={f.album === c.id}
                on={() => set({ ...f, album: f.album === c.id ? "" : c.id })}
              >
                {c.name}
              </B>
            ))}
          </Row>
        </>
      )}
      <Row>
        <B on={() => apply(clear)}>Clear all</B>
        <B
          active
          on={() => {
            if (!invalid) apply(f);
          }}
        >
          Show memories
        </B>
      </Row>
    </Sheet>
  );
}
