import React, { useEffect, useState } from "react";
import {
  Keyboard,
  View,
  Pressable,
  Platform,
  StyleSheet,
  Text,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { House, MapPin, Plus, Layers, UserRound } from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import { useT } from "./ui";
export const tabs = ["Home", "Map", "Add", "Archive", "You"];
const icons = [House, MapPin, Plus, Layers, UserRound];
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
  const color = active ? (t.dark ? "#99BCFF" : "#1B5DCE") : t.sub;
  return (
    <Pressable
      accessibilityRole={add ? "button" : "tab"}
      accessibilityLabel={tabs[i]}
      accessibilityState={{ selected: active }}
      onPressIn={() => {
        if (!reduce) scale.set(withSpring(0.86));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 13, stiffness: 260 }));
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
          <LinearGradient
            colors={["#4189F5", "#1955BA"]}
            style={{
              height: 44,
              width: 44,
              borderRadius: 25,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Plus color="white" size={23} />
          </LinearGradient>
        ) : (
          <>
            <Icon color={color} strokeWidth={active ? 2.4 : 1.8} size={19} />
            <Text
              maxFontSizeMultiplier={1.25}
              style={{
                fontWeight: active ? "700" : "500",
                fontSize: 11,
                color,
              }}
            >
              {tabs[i]}
            </Text>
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
    [width, measure] = useState(0),
    reduce = useReducedMotion();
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
  const [typing, keyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => keyboard(true)),
      hide = Keyboard.addListener("keyboardDidHide", () => keyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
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
  const visibility = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    visibility.set(
      reduce
        ? hidden
          ? 0
          : 1
        : withTiming(hidden ? 0 : 1, { duration: hidden ? 125 : 310 }),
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
