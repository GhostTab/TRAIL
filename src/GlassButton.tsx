import React, { createContext, useContext, useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
  withTiming,
  withSequence,
  interpolate,
  type SharedValue,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { ArrowRight, type LucideIcon } from "lucide-react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";

type Scene = {
  dark: boolean;
  wave: SharedValue<number>;
  navigation: () => boolean;
};
export function useNavigationGate() {
  const until = useRef(0);
  return React.useCallback(() => {
    const now = Date.now();
    if (now < until.current) return false;
    until.current = now + 480;
    return true;
  }, []);
}
export const GlassScene = createContext<Scene | null>(null);
type Props = {
  variant?: "primary" | "secondary" | "icon" | "disabled";
  label: string;
  icon?: LucideIcon;
  on: () => void;
  disabled?: boolean;
  dark?: boolean;
};

function Reflection({
  wave,
  width,
}: {
  wave?: SharedValue<number>;
  width: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const phase = wave?.value ?? 0;
    return {
      opacity: interpolate(phase, [0, 0.24, 0.5, 0.76, 1], [0, 0, 0.09, 0, 0]),
      transform: [
        { translateX: (phase * 2 - 0.5) * (width.value + 120) - 120 },
      ],
    };
  });
  return (
    <Animated.View
      style={[{ position: "absolute", top: 0, bottom: 0, width: 120 }, style]}
    >
      <LinearGradient
        colors={["#B5EFFF00", "#DEFAFF", "#B5EFFF00"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.6 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

export function GlassButton({
  variant = "secondary",
  label,
  icon: Icon,
  on,
  disabled = false,
  dark = false,
}: Props) {
  const scene = useContext(GlassScene);
  const night = scene?.dark ?? dark;
  const primary = variant === "primary" || variant === "disabled";
  const inactive = disabled || variant === "disabled";
  const iconOnly = variant === "icon";
  const ink = primary ? "#FFFFFF" : night ? "#F1F7FF" : "#142A4C";
  const reduce = useReducedMotion();
  const scale = useSharedValue(1),
    pressure = useSharedValue(0),
    arrow = useSharedValue(0);
  const width = useSharedValue(0),
    x = useSharedValue(0),
    y = useSharedValue(0);
  const release = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const localGate = useNavigationGate();
  const latest = useRef(on);
  React.useLayoutEffect(() => {
    latest.current = on;
  }, [on]);
  const gate = scene?.navigation ?? localGate;
  const wave = scene?.wave;
  useEffect(() => () => clearTimeout(release.current), [inactive]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const spot = useAnimatedStyle(() => ({
    opacity: pressure.value * 0.17,
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: 0.55 + pressure.value * 0.45 },
    ],
  }));
  const glint = useAnimatedStyle(() => ({
    opacity: 0.28 + pressure.value * 0.36 + (wave?.value ?? 0) * 0.18,
  }));
  const direction = useAnimatedStyle(() => ({
    transform: [{ translateX: arrow.value }],
  }));
  function activate() {
    if (inactive) return;
    if (!gate()) return;
    Haptics.selectionAsync().catch(() => {});
    if (primary && !reduce) {
      arrow.set(
        withSequence(
          withTiming(6, { duration: 95 }),
          withSpring(0, { damping: 17, stiffness: 260 }),
        ),
      );
      release.current = setTimeout(() => latest.current(), 95);
    } else on();
  }
  const radius = 32;
  const surface = primary ? "#2162CEAD" : night ? "#22344DBD" : "#F6FBFFC7";
  return (
    <Animated.View
      style={[
        {
          maxWidth: "100%",
          borderRadius: radius,
          boxShadow: primary ? "0 4px 14px #2162CE32" : "0 2px 6px #1438700D",
          opacity: inactive ? 0.62 : 1,
        },
        motion,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive }}
        accessibilityLabel={label}
        disabled={inactive}
        onLayout={(e) => width.set(e.nativeEvent.layout.width)}
        onPressIn={(e) => {
          x.set(e.nativeEvent.locationX);
          y.set(e.nativeEvent.locationY);
          if (!reduce) scale.set(withTiming(0.975, { duration: 100 }));
          pressure.set(withTiming(1, { duration: 105 }));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, { stiffness: 310, damping: 23 }));
          pressure.set(withTiming(0, { duration: 330 }));
        }}
        onPress={activate}
        style={{
          overflow: "hidden",
          borderRadius: radius,
          minHeight: primary ? 58 : 48,
          minWidth: 48,
          width: iconOnly ? 48 : undefined,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          paddingHorizontal: iconOnly ? 0 : primary ? 44 : 14,
          paddingVertical: iconOnly ? 0 : 8,
        }}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Platform.OS === "ios" && (
            <BlurView
              tint={night ? "dark" : "light"}
              intensity={night ? 42 : 30}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: surface }]}
          />
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={
              primary
                ? ["#337CE4CC", "#195AC5E0", "#1549A3D9"]
                : night
                  ? ["#A9DAFF21", "#5184C508", "#091C3952"]
                  : ["#FFFFFFCF", "#C7E3FF33", "#A9CCF04A"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            locations={[0, 0.45, 1]}
          />
          <Animated.View style={[StyleSheet.absoluteFill, glint]}>
            <LinearGradient
              colors={["#A8E8FF66", "#A8E8FF0A", "#A8E8FF00"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          {primary && !reduce && !inactive && (
            <Reflection wave={wave} width={width} />
          )}
          <Animated.View
            style={[
              {
                position: "absolute",
                left: -76,
                top: -76,
                width: 152,
                height: 152,
              },
              spot,
            ]}
          >
            <Svg width={152} height={152}>
              <Defs>
                <RadialGradient id="touch" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop
                    offset="0"
                    stopColor={primary || night ? "#C9F5FF" : "#60B5FF"}
                  />
                  <Stop
                    offset="1"
                    stopColor={primary || night ? "#C9F5FF" : "#60B5FF"}
                    stopOpacity={0}
                  />
                </RadialGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#touch)" />
            </Svg>
          </Animated.View>
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: radius,
                boxShadow: "inset 0 -3px 8px #082D661A",
              },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={{ alignItems: "center", flexShrink: 1 }}
        >
          {Icon ? (
            <Icon color={ink} size={20} strokeWidth={1.9} />
          ) : (
            <Text
              style={{
                color: ink,
                fontWeight: "600",
                fontSize: primary ? 17 : 15,
                textAlign: "center",
                letterSpacing: 0.15,
              }}
            >
              {label}
            </Text>
          )}
        </View>
        {primary && (
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", right: 18 }, direction]}
          >
            <ArrowRight size={20} color={ink} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}
