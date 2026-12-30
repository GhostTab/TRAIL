import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { X, ChevronRight } from "lucide-react-native";
import Animated, {
  FadeInDown,
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { IconButton } from "./kit";
import { photo, useT } from "./ui";
import { TrailMascot, type Expression } from "./TrailMascot";
import { TrailDialogue } from "./TrailDialogue";
import { caption, type Summary } from "./profileStats";
import { readable } from "./calendar";
import type { Memory, Point, repository } from "./store";
export type Repo = ReturnType<typeof repository>;
export type Context = {
  places: Map<string, Point>;
  likes: Set<string>;
  repo: Repo;
};
export const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
} as const;
export function T({
  children,
  small = false,
  heading = false,
}: {
  children: React.ReactNode;
  small?: boolean;
  heading?: boolean;
}) {
  const t = useT();
  return (
    <Text
      style={{
        color: small ? t.sub : t.ink,
        fontSize: heading ? 19 : small ? 13 : 15,
        fontWeight: heading ? "600" : small ? "400" : "500",
        lineHeight: heading ? 25 : small ? 18 : 21,
        letterSpacing: heading ? -0.4 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export function Picture({ id }: { id: string }) {
  return (
    <Image
      source={{ uri: photo(id).uri }}
      recyclingKey={id}
      contentFit="cover"
      cachePolicy="memory-disk"
      allowDownscaling
      style={StyleSheet.absoluteFill}
    />
  );
}
export function Tap({
  children,
  on,
  label,
  glass = false,
}: {
  children: React.ReactNode;
  on: () => void;
  label: string;
  glass?: boolean;
}) {
  const t = useT(),
    scale = useSharedValue(1),
    style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => scale.set(withSpring(0.97, { damping: 20 }))}
      onPressOut={() => scale.set(withSpring(1))}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        on();
      }}
    >
      <Animated.View
        style={[
          style,
          glass && {
            borderRadius: 24,
            backgroundColor: t.dark ? "#202c43" : "#ffffffad",
            overflow: "hidden",
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 14,
          },
        ]}
      >
        {glass && (
          <BlurView
            tint={t.dark ? "dark" : "light"}
            intensity={28}
            style={StyleSheet.absoluteFill}
          />
        )}
        {children}
      </Animated.View>
    </Pressable>
  );
}
export function Talk({
  text,
  mood,
  x = 1,
}: {
  text: string;
  mood: Expression;
  x?: number;
}) {
  const [done, finish] = useState(""),
    beat = useSharedValue(0);
  return (
    <View style={row}>
      <TrailMascot
        size={64}
        expression={mood}
        gazeTarget={{ x, y: 0.4 }}
        isSpeaking={text !== done}
        speechBeat={beat}
      />
      <View style={{ flex: 1 }}>
        <TrailDialogue
          key={text}
          compact
          question={text}
          intro=""
          speechBeat={beat}
          speaking={text !== done}
          finish={() => finish(text)}
        />
      </View>
    </View>
  );
}
export function Panel({
  title,
  close,
  children,
  scroll = true,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const t = useT(),
    reduce = useReducedMotion();
  return (
    <Modal
      visible
      animationType={reduce ? "none" : "fade"}
      onRequestClose={close}
    >
      <LinearGradient
        style={{ flex: 1 }}
        colors={t.dark ? ["#122139", t.bg, t.bg] : ["#dfedff", t.bg, t.bg]}
      >
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ ...row, paddingHorizontal: 16, minHeight: 54 }}>
            <View style={{ flex: 1 }}>
              <T heading>{title}</T>
            </View>
            <IconButton icon={X} label="Close" on={close} />
          </View>
          <Animated.View
            entering={FadeInDown.duration(420)}
            style={{ flex: 1 }}
          >
            {scroll ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  padding: 18,
                  gap: 18,
                  paddingBottom: 48,
                }}
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>
    </Modal>
  );
}
function Counter({ n }: { n: number }) {
  const reduce = useReducedMotion(),
    [v, set] = useState(reduce ? n : 0),
    t = useT();
  useEffect(() => {
    if (reduce) return;
    const start = Date.now();
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 480);
      set(Math.round(n * (1 - (1 - p) ** 3)));
      if (p === 1) clearInterval(id);
    }, 32);
    return () => clearInterval(id);
  }, [n, reduce]);
  return (
    <Text
      adjustsFontSizeToFit
      numberOfLines={1}
      style={{
        color: t.ink,
        fontSize: 21,
        fontWeight: "600",
        fontVariant: ["tabular-nums"],
      }}
    >
      {(reduce ? n : v).toLocaleString()}
    </Text>
  );
}
export function Overview({ s, on }: { s: Summary; on: (i: number) => void }) {
  const t = useT();
  return (
    <View style={{ ...row, gap: 0, paddingVertical: 6 }}>
      {[s.items.length, s.places.length, s.photos].map((n, i) => {
        const label = (
          n === 1
            ? ["Memory", "Place", "Photo"]
            : ["Memories", "Places", "Photos"]
        )[i];
        return (
          <View
            key={i}
            style={{
              flex: 1,
              borderLeftWidth: i ? StyleSheet.hairlineWidth : 0,
              borderColor: t.line,
            }}
          >
            <Tap label={n + " " + label} on={() => on(i)}>
              <View
                style={{
                  alignItems: "center",
                  paddingHorizontal: 5,
                  minHeight: 48,
                }}
              >
                <Counter n={n} />
                <T small>{label}</T>
              </View>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}
export function Moment({
  m,
  places,
  on,
}: {
  m: Memory;
  places: Map<string, Point>;
  on?: () => void;
}) {
  const t = useT(),
    place = places.get(m.place || "")?.name,
    title = caption(m, places);
  const content = (
    <View style={{ ...row, minHeight: 58, paddingVertical: 4 }}>
      {!!m.photos.length && (
        <View
          style={{ width: 56, height: 56, borderRadius: 9, overflow: "hidden" }}
        >
          <Picture id={m.photos[0]} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={2}
          style={{ color: t.ink, fontSize: 15, fontWeight: "600" }}
        >
          {title}
        </Text>
        <T small>
          {[readable(m.date), place !== title && place]
            .filter(Boolean)
            .join(" · ")}
        </T>
        {!m.photos.length && !!m.notes && (
          <Text numberOfLines={2} style={{ color: t.sub }}>
            {m.notes}
          </Text>
        )}
      </View>
      {on && <ChevronRight color={t.link} size={17} />}
    </View>
  );
  return on ? (
    <Tap label={title} on={on}>
      {content}
    </Tap>
  ) : (
    content
  );
}
