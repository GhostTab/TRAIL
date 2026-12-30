import React, { useEffect, useState } from "react";
import { Keyboard, Platform, View, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { House, MapPin, Plus, Images, UserRound } from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolateColor,
  withSpring,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import { useT } from "./ui";
export const tabs = ["Home", "Map", "Add", "Memories", "You"];
const icons = [House, MapPin, Plus, Images, UserRound];
function Item({
  i,
  active,
  on,
}: {
  i: number;
  active: boolean;
  on: () => void;
}) {
  const t = useT(),
    Icon = icons[i],
    add = i === 2,
    reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(
    () => progress.set(withTiming(active ? 1 : 0, { duration: 180 })),
    [progress, active],
  );
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      progress.get(),
      [0, 1],
      [t.sub, t.dark ? "#99BCFF" : "#2162CE"],
    ),
  }));
  const muted = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const accent = useAnimatedStyle(() => ({ opacity: progress.get() }));
  return (
    <Pressable
      accessibilityRole={add ? "button" : "tab"}
      accessibilityLabel={tabs[i]}
      accessibilityState={{ selected: active }}
      onPressIn={() => {
        if (!reduce) scale.set(withTiming(0.95, { duration: 150 }));
      }}
      onPressOut={() => {
        scale.set(withTiming(1, { duration: 180 }));
      }}
      onPress={() => {
        if (!active) {
          H.selectionAsync().catch(() => {});
          on();
        }
      }}
      style={{
        flex: 1,
        minHeight: 56,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View style={[{ alignItems: "center", gap: 3 }, style]}>
        {add ? (
          <View
            style={{
              backgroundColor: "#2162CE",
              height: 44,
              width: 44,
              borderRadius: 25,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LinearGradient
              colors={["#4189F5", "#1955BA"]}
              style={[StyleSheet.absoluteFill, { borderRadius: 25 }]}
            />

            <Plus color="white" size={23} />
          </View>
        ) : (
          <>
            <View>
              <Animated.View style={muted}>
                <Icon color={t.sub} size={19} strokeWidth={1.9} />
              </Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, accent]}>
                <Icon
                  color={t.dark ? "#99BCFF" : "#2162CE"}
                  size={19}
                  strokeWidth={2.1}
                />
              </Animated.View>
            </View>
            <Animated.Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.25}
              style={[labelStyle, { fontWeight: "600", fontSize: 11 }]}
            >
              {tabs[i]}
            </Animated.Text>
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}
export function Dock({
  hidden = false,
  tab,
  on,
}: {
  hidden?: boolean;
  tab: number;
  on: (i: number) => void;
}) {
  const t = useT(),
    { bottom } = useSafeAreaInsets(),
    reduce = useReducedMotion();

  const [width, measure] = useState(0);
  const lead = useSharedValue(tab),
    tail = useSharedValue(tab);
  useEffect(() => {
    lead.value = reduce
      ? tab
      : withSpring(tab, { damping: 24, stiffness: 325 });
    tail.value = reduce
      ? tab
      : withSpring(tab, { damping: 25, stiffness: 215 });
  }, [tab, reduce, lead, tail]);
  const motion = useAnimatedStyle(() => {
    const delta = Math.min(0.55, Math.abs(lead.value - tail.value));
    return {
      transform: [
        { translateX: ((lead.value + tail.value) * width) / 2 },
        { scaleX: 1 + delta },
        { scaleY: 1 - delta * 0.28 },
      ],
    };
  });
  const [typing, keyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => keyboard(true)),
      hide = Keyboard.addListener("keyboardDidHide", () => keyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const visibility = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    visibility.set(
      reduce ? (hidden ? 0 : 1) : withTiming(hidden ? 0 : 1, { duration: 180 }),
    );
  }, [hidden, visibility, reduce]);
  const slide = useAnimatedStyle(() => ({
    opacity: visibility.value,
    transform: [{ translateY: (1 - visibility.value) * (100 + bottom) }],
  }));
  if (typing) return null;
  return (
    <Animated.View
      pointerEvents={hidden ? "none" : "auto"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
      style={[
        slide,
        {
          position: "absolute",
          bottom: Math.max(12, bottom),
          alignSelf: "center",
          width: "93%",
          maxWidth: 480,
          borderRadius: 38,
          boxShadow: "0 9px 34px #031F3626",
        },
      ]}
    >
      <View
        style={{
          overflow: "hidden",
          borderRadius: 38,
          padding: 7,
          backgroundColor:
            Platform.OS === "android"
              ? t.paper
              : t.dark
                ? "#161616E8"
                : "#FFFFFFB8",
        }}
      >
        {Platform.OS === "ios" && (
          <BlurView
            tint={t.dark ? "dark" : "light"}
            intensity={75}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View
          onLayout={(e) => measure(e.nativeEvent.layout.width / 5)}
          style={{ flexDirection: "row" }}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                width,
                top: 0,
                bottom: 0,
                borderRadius: 30,
                backgroundColor: t.dark ? "#333333" : "#E3EDFF",
              },
              motion,
            ]}
          />
          {tabs.map((title, i) => (
            <Item key={title} i={i} active={i === tab} on={() => on(i)} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}
