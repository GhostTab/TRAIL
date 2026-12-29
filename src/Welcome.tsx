import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { TrailMascot, useForeground } from "./TrailMascot";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import Animated, {
  Easing,
  cancelAnimation,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  runOnJS,
  type SharedValue,
} from "react-native-reanimated";
import { useT } from "./ui";
import { LinearGradient } from "expo-linear-gradient";
import { JourneyLine } from "./JourneyLine";

const blue = "#2162CE";
const smooth = Easing.inOut(Easing.sin);

function useWave(duration: number) {
  const active = useForeground();
  const phase = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!reduce && active)
      phase.set(
        withRepeat(
          withTiming(1, { duration: duration / 2, easing: smooth }),
          -1,
          true,
        ),
      );
    return () => cancelAnimation(phase);
  }, [duration, phase, reduce, active]);
  return phase;
}

function Light({
  index,
  color,
  size,
}: {
  index: number;
  color: string;
  size: number;
}) {
  const wave = useWave(6800 + index * 930);
  const motion = useAnimatedStyle(() => ({
    opacity: 0.74 + wave.value * 0.26,
    transform: [
      { translateY: (index % 2 ? 1 : -1) * (wave.value - 0.5) * size * 0.42 },
    ],
  }));
  const id = "light" + index;
  return (
    <Animated.View
      renderToHardwareTextureAndroid
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          top: index < 2 ? "12%" : "86%",
          marginTop: -size / 2,
          ...(index % 2 ? { right: -size * 0.53 } : { left: -size * 0.53 }),
        },
        motion,
      ]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="white" />
            <Stop offset=".38" stopColor={color} stopOpacity=".82" />
            <Stop offset=".72" stopColor={color} stopOpacity=".38" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={"url(#" + id + ")"} />
      </Svg>
    </Animated.View>
  );
}

function useReveal(progress: SharedValue<number>, start: number) {
  return useAnimatedStyle(() => {
    const visible = Math.max(0, Math.min(1, (progress.value - start) / 0.32));
    return {
      opacity: visible,
      transform: [{ translateY: 16 * (1 - visible) }],
    };
  });
}

export default function Welcome({
  launch,
  next,
  preview = false,
  children,
  face,
  destination,
}: {
  launch: boolean;
  next: () => void;
  preview?: boolean;
  children?: React.ReactNode;
  face?: Omit<React.ComponentProps<typeof TrailMascot>, "size">;
  destination?: SharedValue<{ x: number; y: number; size: number }>;
}) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const available = height - safe.top - safe.bottom;
  const landscape = width > height && available < 500;
  const compact = available < 630;
  const size = Math.min(
    width * 0.66,
    available * (landscape ? 0.54 : 0.31),
    330,
  );
  const centerX = landscape ? width * 0.25 : width / 2;
  const centerY = safe.top + available * (landscape ? 0.5 : 0.324);
  const reduce = useReducedMotion();
  const [animate] = useState(launch && !reduce);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(!animate);
  const entrance = useSharedValue(animate ? 0 : 1);
  const flight = useSharedValue(animate ? 0 : 1);
  const reveal = useSharedValue(animate ? 0 : 1);
  const tap = useSharedValue(0);
  const inSteps = !!children;
  const position = useSharedValue(inSteps ? 1 : 0);
  useEffect(() => {
    position.set(
      withTiming(inSteps ? 1 : 0, { duration: 360, easing: smooth }),
    );
  }, [inSteps, position]);
  const edgeWave = useWave(7600);
  const verticalGlow = useAnimatedStyle(() => ({
    opacity: 0.76 + edgeWave.value * 0.24,
  }));
  useEffect(() => {
    if (!animate || !loaded) return;
    entrance.set(withSpring(1, { duration: 580, dampingRatio: 0.65 }));
    flight.set(
      withDelay(580, withTiming(1, { duration: 930, easing: Easing.linear })),
    );
    reveal.set(
      withDelay(
        1070,
        withTiming(1, { duration: 500, easing: Easing.linear }, (finished) => {
          if (finished) runOnJS(setReady)(true);
        }),
      ),
    );
  }, [loaded, animate, entrance, flight, reveal]);

  const background = useAnimatedStyle(() => ({
    opacity: 1 - smooth(flight.value),
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: Math.min(
      1,
      Math.max(0, entrance.value) * (0.82 - position.value * 0.56) +
        0.25 * Math.sin(Math.PI * flight.value) +
        tap.value * 0.32,
    ),
  }));
  const mascot = useAnimatedStyle(() => {
    const time = flight.value;
    const jump = Math.max(0, (time - 0.16) / 0.84);
    const travel =
      1 -
      Math.exp(-5 * jump) *
        (Math.cos(5 * jump) + 1.2 * Math.sin(5 * jump)) *
        (1 - jump);
    const arc = Math.sin(Math.PI * jump);
    const squat = Math.sin(Math.PI * Math.min(1, time / 0.32));
    const scale = (0.75 + 0.25 * entrance.value) * (1 - 0.075 * squat);
    const initial = Math.min(width * 0.66, height * 0.68);
    const progress = position.value;
    const target = destination?.value ?? { x: centerX, y: centerY, size };
    const targetSize = target.size;
    return {
      opacity: Math.min(1, entrance.value * 2),
      transform: [
        {
          translateX:
            (width / 2 - centerX) * (1 - travel) +
            arc * 17 +
            (target.x - centerX) * progress,
        },
        {
          translateY:
            (height / 2 - centerY) * (1 - travel) +
            squat * 9 -
            arc * 10 +
            (target.y - centerY) * progress,
        },
        {
          rotate: -9 * (1 - entrance.value) + 5 * arc + "deg",
        },
        {
          scale:
            scale *
            (1 + (initial / size - 1) * (1 - travel)) *
            (1 + (targetSize / size - 1) * progress),
        },
      ],
    };
  });
  const trail = useAnimatedStyle(() => ({
    opacity: smooth(flight.value) * 0.55 * (1 - position.value),
  }));
  const title = useReveal(reveal, 0);
  const subtitle = useReveal(reveal, 0.2);
  const button = useReveal(reveal, 0.4);
  const column = landscape ? width * 0.5 : 0;
  const textTop = landscape
    ? safe.top + available * 0.14
    : centerY + size * 0.5 + 8;
  const limit = Math.min(1.5, available / 500 + 0.4);
  const celebrating =
    face?.expression === "celebrating" ||
    face?.expression === "happy" ||
    face?.expression === "surprised";
  useEffect(() => {
    if (celebrating && !reduce)
      tap.set(
        withTiming(1, { duration: 185 }, (done) => {
          if (done) tap.value = withTiming(0, { duration: 650 });
        }),
      );
  }, [celebrating, reduce, tap]);
  function bounce() {
    if (!reduce)
      tap.set(
        withTiming(1, { duration: 135 }, (finished) => {
          if (finished)
            tap.value = withSpring(0, { stiffness: 215, damping: 15 });
        }),
      );
  }
  return (
    <Animated.View
      exiting={FadeOut.duration(240).reduceMotion(ReduceMotion.System)}
      style={{ flex: 1, overflow: "hidden", backgroundColor: t.bg }}
    >
      <StatusBar style={t.dark || !ready ? "light" : "dark"} />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: blue }, background]}
      />
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, glow]}
      >
        {[false, true].map((right) => (
          <LinearGradient
            key={String(right)}
            colors={
              t.dark
                ? ["#488FFF90", "#2162CE40", "#2162CE00"]
                : ["#529DFF94", "#60B5FF48", "#60B5FF00"]
            }
            start={{ x: right ? 1 : 0, y: 0 }}
            end={{ x: right ? 0 : 1, y: 0 }}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              width: "23%",
              ...(right ? { right: 0 } : { left: 0 }),
            }}
          />
        ))}
        <Animated.View style={[StyleSheet.absoluteFill, verticalGlow]}>
          {(["top", "bottom"] as const).map((edge) => (
            <LinearGradient
              key={edge}
              colors={
                t.dark
                  ? ["#60B5FFB0", "#488FFF55", "#2162CE00"]
                  : ["#60B5FFCC", "#529DFF55", "#529DFF00"]
              }
              start={{ x: 0.5, y: edge === "top" ? 0 : 1 }}
              end={{ x: 0.5, y: edge === "top" ? 1 : 0 }}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                [edge]: 0,
                height: Math.min(width * 0.32, height * 0.2),
              }}
            />
          ))}
        </Animated.View>
        {["#60B5FF", "#A5B4FC", "#A5B4FC", "#60B5FF"].map((color, index) => (
          <Light
            key={index}
            index={index}
            color={color}
            size={Math.min(width * 1.06, height * 0.78, 640)}
          />
        ))}
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: -12,
            right: landscape ? width / 2 - 12 : -12,
            top: centerY + size * 0.24 - 78,
          },
          trail,
        ]}
      >
        <JourneyLine step={5} wide />
      </Animated.View>
      {children}
      <Animated.View
        pointerEvents={face?.interactive === false ? "none" : "auto"}
        style={[
          {
            position: "absolute",
            left: centerX - size / 2,
            top: centerY - size / 2,
          },
          mascot,
        ]}
      >
        <TrailMascot
          {...face}
          size={size}
          interactive={ready && face?.interactive !== false}
          onReact={bounce}
          onLoadEnd={() => setLoaded(true)}
        />
      </Animated.View>
      {!inSteps && (
        <>
          <View
            style={{
              position: "absolute",
              left: column,
              right: landscape ? safe.right : 0,
              top: textTop,
              alignItems: "center",
              gap: 6,
            }}
          >
            <Animated.Text
              accessibilityRole="header"
              maxFontSizeMultiplier={limit}
              style={[
                {
                  color: t.ink,
                  fontFamily: Platform.select({
                    ios: "Georgia",
                    default: "serif",
                  }),
                  fontWeight: "700",
                  fontStyle: "italic",
                  fontSize: compact ? 48 : 62,
                  letterSpacing: -1.8,
                  paddingHorizontal: 8,
                  includeFontPadding: false,
                },
                title,
              ]}
            >
              Trail
            </Animated.Text>
            <Animated.Text
              maxFontSizeMultiplier={limit}
              style={[
                {
                  color: t.sub,
                  fontSize: compact ? 16 : 18,
                  fontWeight: "500",
                  letterSpacing: 0.15,
                  textAlign: "center",
                  paddingHorizontal: 12,
                },
                subtitle,
              ]}
            >
              Every place tells a story.
            </Animated.Text>
          </View>
          <Animated.View
            style={[
              {
                position: "absolute",
                left: column + 24,
                right: 24 + safe.right,
                bottom: safe.bottom + Math.min(64, available * 0.08),
                alignItems: "center",
              },
              button,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              disabled={!ready}
              onPress={next}
              style={({ pressed }) => ({
                backgroundColor: blue,
                width: "100%",
                maxWidth: 370,
                minHeight: 56,
                borderRadius: 28,
                justifyContent: "center",
                alignItems: "center",
                opacity: pressed ? 0.82 : 1,
                paddingVertical: 14,
              })}
            >
              <Text
                maxFontSizeMultiplier={1.5}
                style={{ color: "white", fontWeight: "700", fontSize: 17 }}
              >
                {preview ? "Back to Settings" : "Start exploring"}
              </Text>
            </Pressable>
          </Animated.View>
        </>
      )}
    </Animated.View>
  );
}
