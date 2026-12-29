import { trailHeight, trailLevels, trailY } from "./trailStops";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeOut,
  Easing,
  cancelAnimation,
  runOnJS,
  useReducedMotion,
  type SharedValue,
  ReduceMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Hero, useT, B, photo } from "./ui";
import { Empty } from "./kit";
import { readable } from "./calendar";
import type { Memory, Point } from "./store";

type Props = {
  stops: { memory: Memory; place: Point }[];
  title: (m: Memory) => string;
  open: (id: string) => void;
  startId: string;
  filtered: boolean;
};
export function TrailPlayback({
  startId,
  stops,
  title,
  open,
  filtered,
}: Props) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    reduce = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const [step, setStep] = useState(() =>
    Math.max(
      0,
      stops.findIndex((x) => x.memory.id === startId),
    ),
  );
  const [guide, hint] = useState(!startId && stops.length > 1);
  useEffect(() => {
    if (!guide) return;
    const timer = setTimeout(() => hint(false), 4200);
    return () => clearTimeout(timer);
  }, [guide]);
  const [destination, seek] = useState<number | null>(null);
  const position = useSharedValue(step);
  const last = stops.length - 1;
  const levels = React.useMemo(
    () => trailLevels(stops.map((s) => s.memory.date)),
    [stops],
  );
  const stride = Math.min(158, width * 0.34);
  const first = Math.max(0, step - 3);
  const visible = stops.slice(first, step + 4);
  const current = stops[step];
  const neighbors = [step - 1, step, step + 1].filter(
    (i) => i >= 0 && i <= last,
  );
  const ribbon = useAnimatedStyle(() => ({
    transform: [{ translateX: (first - position.value) * stride }],
  }));
  // The cubic has evenly spaced horizontal controls, so x equals elapsed progress.
  const cursor = useAnimatedStyle(() => ({
    transform: [{ translateY: trailY(levels, position.value) - 22 }],
  }));
  useEffect(() => {
    if (destination === null) return;
    const next = step + Math.sign(destination - step);
    const distance = Math.abs(next - position.get());
    let active = true;
    function finish() {
      if (!active) return;
      setStep(next);
      if (next === destination) seek(null);
    }
    const duration = reduce ? 0 : Math.min(620, 420 * distance);
    const move = withTiming(
      next,
      { duration, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(finish)();
      },
    );
    position.set(move);
    return () => {
      active = false;
      cancelAnimation(position);
    };
  }, [destination, step, position, reduce]);
  function jump(i: number) {
    hint(false);
    seek(i);
  }
  const compact = height < 670;
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingTop: safe.top + 74,
        paddingBottom: safe.bottom + 24,
        alignItems: "center",
        flexGrow: 1,
        justifyContent: "center",
      }}
    >
      {!current ? (
        <Empty
          title={
            filtered
              ? "No dated places match your filters"
              : "Your trail starts here"
          }
          detail="Choose a date and a place for a memory to include it here."
        />
      ) : (
        <View style={{ width: "100%", gap: compact ? 8 : 16 }}>
          <View style={{ height: 58 * fontScale }}>
            {neighbors.map((index) => (
              <StopLayer
                key={stops[index].memory.id}
                index={index}
                position={position}
                current={stops[index]}
                active={step === index}
                part="header"
              />
            ))}
          </View>
          <View style={{ height: trailHeight, overflow: "hidden" }}>
            <Animated.View
              style={[
                {
                  position: "absolute",
                  left: "50%",
                  marginLeft: -24,
                  height: trailHeight,
                  width: stride * visible.length,
                },
                ribbon,
              ]}
            >
              {visible.map(({ memory }, j) => {
                const i = first + j,
                  y = levels[i],
                  nextY = levels[i + 1] ?? y;
                return (
                  <View
                    key={memory.id}
                    style={{
                      position: "absolute",
                      left: j * stride,
                      width: stride,
                      height: trailHeight,
                    }}
                  >
                    {i < last && (
                      <Svg
                        pointerEvents="none"
                        style={{ marginLeft: 24 }}
                        width={stride + 1}
                        height={trailHeight}
                      >
                        <Path
                          d={
                            "M0 " +
                            y +
                            " C" +
                            stride / 3 +
                            " " +
                            y +
                            " " +
                            (2 * stride) / 3 +
                            " " +
                            nextY +
                            " " +
                            stride +
                            " " +
                            nextY
                          }
                          stroke={i < step ? t.link : t.sub}
                          strokeOpacity={i < step ? 1 : 0.48}
                          strokeWidth={2.5}
                          fill="none"
                        />
                      </Svg>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={"Go to " + title(memory)}
                      onPress={() => jump(i)}
                      style={{
                        position: "absolute",
                        left: 0,
                        top: y - 24,
                        width: 48,
                        height: 48,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <View
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: t.paper,
                          borderWidth: 3,
                          borderColor: i <= step ? t.link : t.sub,
                        }}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[
                { position: "absolute", alignSelf: "center", top: 0 },
                cursor,
              ]}
            >
              <Svg width={44} height={44}>
                <Circle cx={22} cy={22} r={21} fill={t.link} opacity={0.14} />
                <Circle
                  cx={22}
                  cy={22}
                  r={10}
                  fill={t.link}
                  stroke={t.bg}
                  strokeWidth={3}
                />
              </Svg>
            </Animated.View>
          </View>
          <View
            style={{
              paddingHorizontal: 20,
              width: "100%",
              maxWidth: 530,
              alignSelf: "center",
              gap: 14,
            }}
          >
            <View>
              <View
                style={{
                  height:
                    photoHeight(height) +
                    30 +
                    2 * titleLine(height) * fontScale,
                }}
              >
                {neighbors.map((index) => (
                  <StopLayer
                    key={stops[index].memory.id}
                    index={index}
                    position={position}
                    current={stops[index]}
                    active={step === index}
                    part="body"
                  />
                ))}
              </View>
              {last > 0 && (
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: 0,
                    right: 0,
                    flexDirection: "row",
                  }}
                >
                  {([-1, 1] as const).map((direction) => {
                    const target = (destination ?? step) + direction;
                    const disabled = target < 0 || target > last;
                    return (
                      <Pressable
                        key={direction}
                        accessibilityRole="button"
                        accessibilityLabel={
                          direction < 0 ? "Previous memory" : "Next memory"
                        }
                        accessibilityState={{ disabled }}
                        disabled={disabled}
                        style={{ flex: 1 }}
                        onPress={() => jump(target)}
                      />
                    );
                  })}
                </View>
              )}
            </View>
            <View style={{ height: 28, justifyContent: "center" }}>
              {guide && (
                <Animated.View
                  exiting={FadeOut.duration(220).reduceMotion(
                    ReduceMotion.System,
                  )}
                >
                  <Text
                    accessibilityLiveRegion="polite"
                    style={{
                      textAlign: "center",
                      fontSize: 14,
                      fontWeight: "600",
                      color: t.link,
                    }}
                  >
                    Tap left to go back · Tap right to advance
                  </Text>
                </Animated.View>
              )}
            </View>
            <B
              active
              on={() => open(stops[Math.round(position.get())].memory.id)}
            >
              Open memory
            </B>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const photoHeight = (height: number) =>
  Math.max(180, Math.min(360, height * 0.36));
const titleLine = (height: number) => (height < 670 ? 25 : 28);
function StopLayer({
  index,
  current,
  active,
  position,
  part,
}: {
  index: number;
  current: Props["stops"][number];
  active: boolean;
  position: SharedValue<number>;
  part: "header" | "body";
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const offset = Math.max(-1, Math.min(1, index - position.value));
    const amount = Math.abs(offset);
    return {
      opacity: 1 - amount,
      transform: [
        { translateX: reduce ? 0 : offset * (part === "header" ? 14 : 26) },
        { scale: reduce || part === "header" ? 1 : 1 - amount * 0.025 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      style={[{ position: "absolute", left: 0, right: 0, top: 0 }, style]}
    >
      {part === "header" ? (
        <View style={{ alignItems: "center", gap: 4, paddingHorizontal: 20 }}>
          <Text
            style={{
              color: t.link,
              fontSize: 12,
              fontWeight: "700",
              letterSpacing: 1.5,
            }}
          >
            {readable(current.memory.date).toUpperCase()}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontWeight: "700", fontSize: 21, color: t.ink }}
          >
            {current.place.name}
          </Text>
        </View>
      ) : (
        <StopBody current={current} />
      )}
    </Animated.View>
  );
}
function StopBody({ current }: { current: Props["stops"][number] }) {
  const { height } = useWindowDimensions();
  const compact = height < 670;
  const t = useT();
  const memory = current?.memory;
  const photos = React.useMemo(
    () => memory?.photos.filter((id) => photo(id).exists) ?? [],
    [memory],
  );
  const event =
    (memory &&
      [
        memory.title,
        memory.details.Event,
        memory.details.Tour,
        memory.details.Artist,
        memory.details.Occasion,
        memory.details.Exhibition,
        memory.details.Activity,
        memory.details.Teams,
        memory.details.Destination,
        memory.details.Dishes,
        memory.details.Drinks,
      ]
        .find((v) => v?.trim() && v.trim() !== current.place.name.trim())
        ?.trim()) ||
    memory?.category;

  return (
    <>
      
      <View
        style={{
          height: photoHeight(height),
          marginHorizontal: 10,
          marginTop: 16,
        }}
      >
        {photos
          .slice(1, 3)
          .reverse()
          .map((id, i, stack) => {
            const depth = stack.length - i;
            return (
              <Image
                key={id}
                source={photo(id).uri}
                style={{
                  position: "absolute",
                  top: -depth * 7,
                  left: 4,
                  right: 4,
                  bottom: 6,
                  borderRadius: 16,
                  transform: [{ rotate: depth === 1 ? "3deg" : "-3deg" }],
                }}
              />
            );
          })}
        <Hero m={{ ...current.memory, photos }} artwork caption="" />
      </View>
      <View accessibilityLiveRegion="polite" style={{ paddingTop: 14, gap: 5 }}>
        <Text
          numberOfLines={2}
          style={{
            lineHeight: titleLine(height),
            fontSize: compact ? 20 : 23,
            fontWeight: "700",
            letterSpacing: -0.45,
            color: t.ink,
          }}
        >
          {event}
        </Text>
      </View>
    </>
  );
}
