import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  useReducedMotion,
  FadeInDown,
  ReduceMotion,
} from "react-native-reanimated";
import { useT } from "./ui";
const Stroke = Animated.createAnimatedComponent(Path);
export function JourneyLine({
  step,
  wide = false,
}: {
  step: number;
  wide?: boolean;
}) {
  const t = useT(),
    reduce = useReducedMotion();
  const progress = useSharedValue(reduce ? step / 5 : 0);
  useEffect(() => {
    progress.set(
      reduce ? step / 5 : withTiming(step / 5, { duration: wide ? 860 : 420 }),
    );
  }, [progress, reduce, step, wide]);
  const length = wide ? 490 : 260;
  const animated = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
  }));
  const curve = wide
    ? "M-10 110 C65 122 84 17 154 58 S242 164 317 95 S419 26 439 38"
    : "M10 21 Q40 21 70 12 T130 17 T190 19 T250 14";
  return (
    <View
      accessible={!wide}
      accessibilityRole={wide ? undefined : "progressbar"}
      accessibilityLabel={wide ? undefined : "Your journey"}
      accessibilityValue={wide ? undefined : { min: 0, max: 5, now: step }}
      style={{ width: "100%", height: wide ? 156 : 34 }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={wide ? "0 0 420 156" : "0 0 260 34"}
      >
        <Path
          d={curve}
          fill="none"
          stroke={t.line}
          strokeWidth={wide ? 1 : 2}
        />
        <Stroke
          d={curve}
          stroke={t.link}
          fill="none"
          strokeLinecap="round"
          strokeWidth={wide ? 2 : 2.4}
          strokeDasharray={[length, length]}
          animatedProps={animated}
        />
        {!wide &&
          [21, 12, 17, 19, 14].map((cy, i) => (
            <Circle
              key={i}
              cx={10 + 60 * i}
              cy={cy}
              r={step === i + 1 ? 5 : 3}
              fill={i < step ? t.link : t.line}
            />
          ))}
      </Svg>
    </View>
  );
}
export function Arrival() {
  const t = useT();
  return (
    <Animated.View
      entering={FadeInDown.duration(260).reduceMotion(ReduceMotion.System)}
      style={{
        width: 128,
        height: 34,
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      <View style={{ flex: 1 }}>
        <JourneyLine step={5} />
      </View>
      <View
        style={{
          height: 18,
          width: 18,
          backgroundColor: t.link,
          borderRadius: 10,
          borderBottomRightRadius: 0,
          transform: [{ rotate: "45deg" }],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: t.paper,
          }}
        />
      </View>
    </Animated.View>
  );
}
