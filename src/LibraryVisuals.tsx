import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  LinearTransition,
} from "react-native-reanimated";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Grid3X3, CalendarDays, Layers } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { photo, useT } from "./ui";
import { TrailDialogue } from "./TrailDialogue";
import { TrailMascot, type Expression } from "./TrailMascot";

export const tick = () => void Haptics.selectionAsync().catch(() => {});
export const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 6,
} as const;
export function Glass({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <View
      style={{
        borderRadius: 26,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: t.dark ? "#ffffff24" : "#c7daee",
        backgroundColor: t.dark ? "#202939ed" : "#e6effcea",
      }}
    >
      <BlurView
        style={StyleSheet.absoluteFill}
        tint={t.dark ? "dark" : "light"}
        intensity={24}
      />
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={["#ffffff23", "#9dc6ff0b"]}
      />
      {children}
    </View>
  );
}
export const modes = ["Gallery", "Calendar", "Collections"];
export function Tabs({
  mode,
  set,
}: {
  mode: number;
  set: (v: number) => void;
}) {
  const t = useT(),
    [width, measure] = useState(0),
    x = useSharedValue(0);
  const { fontScale } = useWindowDimensions();
  useEffect(() => {
    x.set(withSpring((mode * width) / 3, { damping: 22, stiffness: 230 }));
  }, [mode, width, x]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }],
  }));
  return (
    <View
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: t.line,
      }}
    >
      <View
        onLayout={(e) => measure(e.nativeEvent.layout.width)}
        style={{ ...row, gap: 0 }}
      >
        <Animated.View
          style={[
            {
              position: "absolute",
              height: 3,
              bottom: 0,
              left: width / 15,
              width: width / 5,
              backgroundColor: t.dark ? t.link : "#2162CE",
              borderRadius: 2,
            },
            motion,
          ]}
        />
        {modes.map((label, i) => {
          const Icon = [Grid3X3, CalendarDays, Layers][i],
            color = mode === i ? t.link : t.sub;
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: i === mode }}
              onPress={() => {
                tick();
                set(i);
              }}
              style={{
                ...row,
                flex: 1,
                minHeight: 44,
                justifyContent: "center",
                gap: 4,
              }}
            >
              {(width >= 335 * fontScale || fontScale > 1.35) && (
                <Icon size={16} color={color} />
              )}
              {fontScale <= 1.35 && (
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={{
                    fontSize: 13,
                    fontWeight: mode === i ? "600" : "500",
                    color,
                    flexShrink: 1,
                  }}
                >
                  {label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
export function Thumb({ id }: { id: string }) {
  return (
    <Image
      source={{ uri: photo(id).uri }}
      recyclingKey={id}
      contentFit="cover"
      cachePolicy="memory-disk"
      allowDownscaling
      style={[StyleSheet.absoluteFill, { borderRadius: 5 }]}
    />
  );
}
export function Message({ text, mood }: { text: string; mood: Expression }) {
  return <Speech key={text} text={text} mood={mood} />;
}
function Speech({ text, mood }: { text: string; mood: Expression }) {
  const [speaking, speak] = useState(true),
    beat = useSharedValue(0);

  return (
    <Animated.View
      layout={LinearTransition}
      entering={FadeIn}
      style={{ ...row, paddingVertical: 12 }}
    >
      <TrailMascot
        size={72}
        expression={mood}
        gazeTarget={{ x: 1, y: 0 }}
        speechBeat={beat}
        isSpeaking={speaking}
      />
      <View style={{ flex: 1 }}>
        <TrailDialogue
          key={text}
          compact
          intro=""
          question={text}
          speaking={speaking}
          finish={() => speak(false)}
          speechBeat={beat}
        />
      </View>
    </Animated.View>
  );
}
