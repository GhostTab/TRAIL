import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { TrailMascot, useForeground } from "./TrailMascot";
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
import { GlassButton, GlassScene, useNavigationGate } from "./GlassButton";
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
  onArrival,
}: {
  launch: boolean;
  next: () => void;
  preview?: boolean;
  children?: React.ReactNode;
  face?: Omit<React.ComponentProps<typeof TrailMascot>, "size">;
  onArrival?: () => void;
  destination?: SharedValue<{ x: number; y: number; size: number }>;
}) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const available = height - safe.top - safe.bottom;
  const landscape = width > height && available < 500;
  const compact = available < 630;
  const [footerHeight, setFooterHeight] = useState(compact ? 184 : 228);
  const bottomGap = Math.min(32, available * 0.04);
  const artHeight = landscape
    ? available
    : Math.max(80, available - footerHeight - bottomGap);
  const size = Math.min(
    width * (landscape ? 0.44 : 0.92),
    artHeight * 0.88,
    460,
  );
  const centerX = landscape ? width * 0.25 : width / 2;
  const centerY = safe.top + artHeight * (landscape ? 0.5 : 0.54);
  const reduce = useReducedMotion();
  const [animate] = useState(launch && !reduce);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(!animate);
  const entrance = useSharedValue(animate ? 0 : 1);
  const flight = useSharedValue(animate ? 0 : 1);
  const reveal = useSharedValue(animate ? 0 : 1);
  const inSteps = !!children;
  const position = useSharedValue(inSteps ? 1 : 0);
  useEffect(() => {
    position.set(
      withTiming(inSteps ? 1 : 0, { duration: 360, easing: smooth }),
    );
  }, [inSteps, position]);
  const buttonWave = useWave(7600);
  const navigation = useNavigationGate();
  const glass = React.useMemo(
    () => ({ dark: t.dark, wave: buttonWave, navigation }),
    [t.dark, buttonWave, navigation],
  );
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

  const arrival = useSharedValue(0);
  const arrived = React.useRef(onArrival);
  React.useLayoutEffect(() => {
    arrived.current = onArrival;
  }, [onArrival]);
  const complete = React.useCallback(() => arrived.current?.(), []);
  const leaving = !!onArrival;
  useEffect(() => {
    if (leaving)
      arrival.set(
        withTiming(1, { duration: 460, easing: smooth }, (finished) => {
          if (finished) runOnJS(complete)();
        }),
      );
  }, [arrival, complete, leaving]);
  const fade = useAnimatedStyle(() => ({ opacity: 1 - arrival.value }));
  const background = useAnimatedStyle(() => ({
    opacity: 1 - smooth(flight.value),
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
    const toHome = arrival.value;
    const targetSize = target.size + (78 - target.size) * toHome;
    return {
      opacity: Math.min(1, entrance.value * 2),
      transform: [
        {
          translateX:
            (width / 2 - centerX) * (1 - travel) +
            arc * 17 +
            (target.x - centerX + (safe.left + 54 - target.x) * toHome) *
              progress,
        },
        {
          translateY:
            (height / 2 - centerY) * (1 - travel) +
            squat * 9 -
            arc * 10 +
            (target.y - centerY + (safe.top + 49 - target.y) * toHome) *
              progress,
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
  const contentWidth = Math.min(480, width - column - safe.right - 48);
  const wordmarkWidth = Math.min(column || width, 560) * 0.84;
  const headlineSize = Math.min(
    landscape ? 34 : compact ? 38 : 46,
    contentWidth / 7.2,
  );
  return (
    <GlassScene.Provider value={glass}>
      <Animated.View
        exiting={
          leaving
            ? undefined
            : FadeOut.duration(240).reduceMotion(ReduceMotion.System)
        }
        style={{ flex: 1, overflow: "hidden", backgroundColor: t.bg }}
      >
        <StatusBar style={t.dark || !ready ? "light" : "dark"} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: blue },
            background,
          ]}
        />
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
        {inSteps && (
          <Animated.View
            style={[{ flex: 1 }, fade]}
            pointerEvents={leaving ? "none" : "auto"}
          >
            {children}
          </Animated.View>
        )}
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
            onLoadEnd={() => setLoaded(true)}
          />
        </Animated.View>
        {!inSteps && (
          <>
            <Animated.View
              pointerEvents="none"
              accessible
              accessibilityLabel="Trail"
              style={[
                {
                  position: "absolute",
                  top: centerY,
                  left: centerX - wordmarkWidth / 2,
                  width: wordmarkWidth,
                  flexDirection: "row",
                  justifyContent: "space-between",
                },
                title,
              ]}
            >
              {Array.from("TRAIL", (letter, index) => (
                <Text
                  key={letter}
                  allowFontScaling={false}
                  style={{
                    color: index === 0 || index === 4 ? t.ink : "#131827",
                    fontWeight: "800",
                    fontSize: wordmarkWidth * 0.12,
                    includeFontPadding: false,
                  }}
                >
                  {letter}
                </Text>
              ))}
            </Animated.View>
            <View
              onLayout={(event) =>
                setFooterHeight(event.nativeEvent.layout.height)
              }
              style={{
                position: "absolute",
                width: contentWidth,
                left: column + (width - column - safe.right - contentWidth) / 2,
                bottom: safe.bottom + bottomGap,
                gap: landscape ? 18 : compact ? 24 : 34,
              }}
            >
              <Animated.Text
                accessibilityRole="header"
                maxFontSizeMultiplier={1.2}
                style={[
                  {
                    color: t.ink,
                    fontWeight: "800",
                    fontSize: headlineSize,
                    fontStyle: "normal",
                    lineHeight: headlineSize * 1.06,
                    letterSpacing: -headlineSize * 0.046,
                    textAlign: "left",
                  },
                  subtitle,
                ]}
              >
                {"Every memory\nleaves a trail"}
              </Animated.Text>
              <Animated.View style={button}>
                <GlassButton
                  variant={preview ? "secondary" : "primary"}
                  disabled={!ready}
                  on={next}
                  label={preview ? "Back to Settings" : "Start exploring"}
                />
              </Animated.View>
            </View>
          </>
        )}
      </Animated.View>
    </GlassScene.Provider>
  );
}
