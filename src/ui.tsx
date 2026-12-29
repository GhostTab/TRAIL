import { readable } from "./calendar";
import React, { createContext, useContext } from "react";
import {
  Platform,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { File, Paths } from "expo-file-system";
import { Coffee, Globe2, Music, Utensils, Mountain } from "lucide-react-native";
import Svg, { Circle, Ellipse, Path, G } from "react-native-svg";
import Animated, {
  FadeInDown,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  useReducedMotion,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import type { Memory } from "./store";
export const light = {
  bg: "#F3F5FA",
  ink: "#131827",
  sub: "#53647B",
  paper: "#FFFFFFF7",
  line: "#D1E0E6",
  dark: false,
  accent: "#2162CE",
  link: "#1857BA",
  danger: "#B22541",
  wash: "#E8EEF7",
};
export const dark = {
  bg: "#080808",
  ink: "#F7F7F7",
  sub: "#B3B3B3",
  paper: "#1B1B1BFA",
  line: "#383838",
  dark: true,
  accent: "#2465CB",
  link: "#C4DBFF",
  danger: "#FF9BA7",
  wash: "#262626",
};
export const Theme = createContext(light);
export const useT = () => useContext(Theme);
type C = { children: React.ReactNode };
export const skyTop = (dark: boolean) => (dark ? "#101625" : "#ADD8FA");
export function Page({ children, sky }: C & { sky?: React.ReactNode }) {
  const t = useT();
  return (
    <LinearGradient
      colors={sky ? [t.bg, t.bg] : [t.dark ? "#101010" : "#FFFFFF", t.bg, t.bg]}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: sky ? t.bg : undefined }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 132 }}
          >
            {sky}
            <Animated.View
              entering={FadeInDown.duration(330).reduceMotion(
                ReduceMotion.System,
              )}
              style={{
                gap: 14,
                paddingHorizontal: 18,
                paddingTop: sky ? 10 : 18,
              }}
            >
              {children}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
export function T({
  children,
  size = 16,
  muted = false,
  white = false,
}: C & { size?: number; muted?: boolean; white?: boolean }) {
  const t = useT();
  return (
    <Text
      style={{
        color: white ? "white" : muted ? t.sub : t.ink,
        fontSize: size >= 26 ? 23 : size >= 19 ? 17 : Math.min(size, 15),
        fontWeight: size >= 19 ? "700" : size <= 13 ? "600" : "400",
        lineHeight:
          (size >= 26 ? 23 : size >= 19 ? 17 : Math.min(size, 15)) * 1.38,
        letterSpacing:
          size >= 26 ? -1 : size >= 19 ? -0.5 : size <= 13 ? 0.6 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export function Row({ children }: C) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      {children}
    </View>
  );
}
export function Glass({ children }: C) {
  const t = useT();
  return (
    <View
      style={{
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: Platform.OS === "android" ? t.paper : undefined,
        padding: 18,
        gap: 12,
      }}
    >
      {Platform.OS === "ios" && (
        <BlurView
          tint={t.dark ? "dark" : "light"}
          intensity={90}
          style={StyleSheet.absoluteFill}
        />
      )}
      {children}
    </View>
  );
}
export function B({
  children,
  on,
  active = false,
  compact = false,
}: C & { on: () => void; active?: boolean; compact?: boolean }) {
  const t = useT(),
    scale = useSharedValue(1),
    reduce = useReducedMotion();
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Animated.View
      style={[
        {
          maxWidth: "100%",
          minHeight: compact ? 48 : undefined,
          justifyContent: "center",
        },
        motion,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        hitSlop={compact ? { top: 8, bottom: 8 } : 2}
        onPressIn={() => {
          if (!reduce)
            scale.set(withSpring(0.965, { stiffness: 420, damping: 24 }));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, { stiffness: 340, damping: 18 }));
        }}
        onPress={() => {
          H.selectionAsync().catch(() => {});
          on();
        }}
        style={{
          borderRadius: 26,
          overflow: "hidden",
          minHeight: compact ? 32 : 44,
          justifyContent: "center",
          alignItems: "center",
          paddingVertical: compact ? 6 : 10,
          paddingHorizontal: compact ? 11 : 14,
          backgroundColor: active
            ? compact && t.dark
              ? t.ink
              : t.accent
            : t.paper,
        }}
      >
        {active && !compact && (
          <LinearGradient
            colors={["#3379ED", "#2057BC"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        <Text
          style={{
            color: active ? (compact && t.dark ? t.bg : "white") : t.ink,
            fontSize: compact ? 13 : 14,
            fontWeight: "600",
            textAlign: "center",
          }}
        >
          {children}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
export function Field({
  label,
  value,
  set,
  multi = false,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  multi?: boolean;
}) {
  const t = useT();
  return (
    <View style={{ gap: 6 }}>
      <T muted size={13}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        style={{
          fontSize: 15,
          color: t.ink,
          backgroundColor: t.paper,
          minHeight: multi ? 120 : 54,
          padding: 14,
          borderRadius: 18,
        }}
        value={value}
        onChangeText={set}
        multiline={multi}
      />
    </View>
  );
}
export const photo = (key: string) =>
  new File(Paths.document, "trail-" + key + ".jpg");

function Horizon({ large }: { large: boolean }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 360 300"
      preserveAspectRatio="xMidYMid slice"
      style={StyleSheet.absoluteFill}
    >
      <G transform={large ? "translate(214 111)" : "translate(260 125)"}>
        {[66, 83, 98, 122].map((r, i) => (
          <Circle
            key={r}
            r={r}
            stroke="white"
            fill="none"
            strokeOpacity={0.44 - i * 0.08}
            strokeWidth={0.9}
          />
        ))}
        <G rotation={-24}>
          <Circle r={66} fill="#FFFFFF14" />
          {[24, 48].map((x) => (
            <Ellipse key={x} rx={x} ry={66} stroke="#FFFFFF48" fill="none" />
          ))}
          {[-38, 0, 38].map((y) => (
            <Ellipse
              key={y}
              cy={y}
              rx={y ? 54 : 66}
              ry={13}
              stroke="#FFFFFF55"
              fill="none"
            />
          ))}
          <Ellipse
            rx={112}
            ry={33}
            fill="none"
            stroke="#FFFFFFA8"
            strokeWidth={1.3}
          />
          <Circle cx={98} cy={-16} r={12} fill="#FFFFFF36" />
          <Circle cx={98} cy={-16} r={5} fill="#FFF8D5" />
        </G>
      </G>
      <Path d="M0 173 Q74 122 152 169 T360 145 V300 H0Z" fill="#FFFFFF24" />
      <Path d="M0 182 Q86 211 192 174 T360 192 V300 H0Z" fill="#0F41616E" />
      <Path d="M0 206 Q88 161 200 217 T360 194 V300 H0Z" fill="#0F354F80" />
    </Svg>
  );
}

export function Hero({
  m,
  caption,
  large = false,
  thumb = false,
  artwork = false,
}: {
  m?: Memory;
  caption: string;
  large?: boolean;
  thumb?: boolean;
  artwork?: boolean;
}) {
  const cat = m?.category || "Trail",
    Icon =
      cat === "Concert"
        ? Music
        : cat === "Café"
          ? Coffee
          : cat === "Restaurant"
            ? Utensils
            : cat === "Adventure"
              ? Mountain
              : Globe2;
  const file = m?.photos[0] && photo(m.photos[0]);
  const hasPhoto = file && file.exists;
  return (
    <LinearGradient
      colors={
        cat === "Concert"
          ? ["#988ACA", "#404878", "#24234C"]
          : cat === "Restaurant" || cat === "Café"
            ? ["#E0AB80", "#AB766C", "#563E58"]
            : ["#EBCAD9", "#99AEEC", "#4660A2"]
      }
      start={{ x: 0.12, y: 0 }}
      end={{ x: 0.78, y: 1 }}
      style={{
        flex: artwork ? 1 : undefined,
        minHeight: artwork ? 0 : thumb ? 76 : large ? 300 : 186,
        borderRadius: thumb ? 10 : 16,
        padding: thumb ? 0 : large ? 20 : 14,
        overflow: "hidden",
        justifyContent: "flex-end",
        gap: 6,
      }}
    >
      {hasPhoto ? (
        <Image
          source={file.uri}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : (
        <Horizon large={large} />
      )}
      {!thumb && !artwork && (
        <>
          <LinearGradient
            colors={["transparent", "#051C3010", "#06182CEB"]}
            locations={[0, 0.36, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              flexWrap: "wrap",
            }}
          >
            <Icon size={16} color="white" />
            <Text
              numberOfLines={1}
              style={{
                color: "white",
                flexShrink: 1,
                fontSize: 12,
                fontWeight: "600",
              }}
            >
              {m
                ? readable(m.date).replace(/([A-Za-z]{3})[a-z]+/, "$1") || cat
                : cat}
            </Text>
          </View>
          <T white size={large ? 29 : 21}>
            {caption}
          </T>
        </>
      )}
    </LinearGradient>
  );
}
