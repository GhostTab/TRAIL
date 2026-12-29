import React, { useEffect, useState, useRef } from "react";
import { AppState, Image, Pressable, StyleSheet } from "react-native";
import * as H from "expo-haptics";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  cancelAnimation,
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
  withDelay,
  withRepeat,
  withSpring,
  withSequence,
  type SharedValue,
} from "react-native-reanimated";

export const expressions = [
  "idle",
  "blinking",
  "curious",
  "speaking",
  "listening",
  "thinking",
  "happy",
  "excited",
  "surprised",
  "confused",
  "sleepy",
  "celebrating",
] as const;
export type Expression = (typeof expressions)[number];
type Target = { x: number; y: number };
type Props = {
  size: number;
  expression?: Expression;
  gazeTarget?: Target;
  isSpeaking?: boolean;
  speechBeat?: SharedValue<number>;
  isTyping?: boolean;
  interactive?: boolean;
  autoBlink?: boolean;
  onLoadEnd?: () => void;
  onReact?: () => void;
  still?: boolean;
  activity?: number;
  blinkSignal?: number;
  firstLetter?: number;
};
export function useForeground() {
  const [active, set] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      set(state === "active"),
    );
    return () => sub.remove();
  }, []);
  return active;
}
const EyePath = Animated.createAnimatedComponent(Path);
type Motion = SharedValue<number>;
function Eye({
  right = false,
  mood,
  blink,
  speech,
  x,
  y,
  resting,
}: {
  right?: boolean;
  mood: Expression;
  blink: Motion;
  speech: Motion;
  x: Motion;
  y: Motion;
  resting: boolean;
}) {
  const width = useSharedValue(80),
    height = useSharedValue(right ? 152 : 153);
  const rotation = useSharedValue(right ? 15.7 : 16),
    curve = useSharedValue(0);
  useEffect(() => {
    const arch = mood === "happy" || mood === "celebrating";
    const narrow = mood === "confused" && !right;
    const surprised = mood === "surprised";
    const excited = mood === "excited";
    const timing = { duration: resting ? 680 : 235 };
    let eyeWidth = 80;
    let eyeHeight = right ? 152 : 153;
    if (resting) {
      eyeWidth = 73;
      eyeHeight = 16;
    } else if (arch) {
      eyeWidth = 94;
      eyeHeight = 32;
    } else if (narrow) {
      eyeWidth = 59;
      eyeHeight = 99;
    } else if (surprised) {
      eyeWidth = 111;
      eyeHeight = 130;
    } else if (excited) {
      eyeWidth = 92;
      eyeHeight = 165;
    } else if (mood === "curious") {
      eyeHeight = right ? 136 : 168;
    }
    width.set(withTiming(eyeWidth, timing));
    height.set(withTiming(eyeHeight, timing));
    rotation.set(
      withTiming(resting ? 3 : narrow ? 23 : right ? 15.7 : 16, timing),
    );
    curve.set(withTiming(arch ? 1 : 0, timing));
  }, [mood, right, resting, width, height, rotation, curve]);
  const props = useAnimatedProps(() => {
    const cx = (right ? 743.75 : 606.15) + x.value + speech.value * 2,
      cy = (right ? 439.35 : 404.75) + y.value - speech.value * 3;
    const angle = (rotation.value * Math.PI) / 180;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const w = width.value * (1 - 0.025 * speech.value);
    const h =
      height.value * (1 + 0.09 * speech.value) * (1 - 0.9 * blink.value);
    // A capsule is a round-capped segment. Bend its centerline into an arch.
    const diameter = Math.min(w, h);
    const dx = Math.max(0.001, (w - diameter) / 2),
      dy = (h - diameter) / 2;
    const rise = curve.value * (1 - blink.value) * (24 + speech.value * 2);
    const ax = dx * cos - dy * sin,
      ay = dx * sin + dy * cos;
    return {
      strokeWidth: diameter,
      d:
        "M" +
        (cx - ax - rise * sin) +
        " " +
        (cy - ay + rise * cos) +
        " Q" +
        (cx + 3 * rise * sin) +
        " " +
        (cy - 3 * rise * cos) +
        " " +
        (cx + ax - rise * sin) +
        " " +
        (cy + ay + rise * cos),
    };
  });
  return (
    <EyePath
      fill="none"
      stroke="#021846"
      strokeLinecap="round"
      animatedProps={props}
    />
  );
}

export function TrailMascot({
  size,
  expression = "idle",
  interactive = true,
  autoBlink = true,
  gazeTarget,
  isSpeaking = false,
  speechBeat,
  isTyping = false,
  onReact,
  onLoadEnd,
  still = false,
  activity = 0,
  blinkSignal = 0,
  firstLetter = 0,
}: Props) {
  const active = useForeground(),
    reduce = useReducedMotion(),
    moving = active && !reduce && !still;
  const lastBlink = useRef(0);
  const [reaction, react] = useState<Expression>();
  const [sleepAfter, sleeping] = useState<string>();
  const [touch, touched] = useState(0);
  const lastTap = useRef(0),
    held = useRef(false);
  const interaction = [touch, activity, expression].join("-");
  const sleep = interactive && interaction === sleepAfter;
  const mood =
    reaction ?? (sleep ? "sleepy" : isTyping ? "listening" : expression);
  const resting = mood === "sleepy";
  const blink = useSharedValue(0),
    demoSpeech = useSharedValue(0),
    x = useSharedValue(0),
    y = useSharedValue(0);
  const speech = speechBeat ?? demoSpeech;
  const drift = useSharedValue(0),
    turn = useSharedValue(0),
    squash = useSharedValue(1),
    jump = useSharedValue(0);
  useEffect(() => {
    if (!active || !interactive) return;
    const timer = setTimeout(() => sleeping(interaction), 30000);
    return () => clearTimeout(timer);
  }, [active, interaction, interactive]);
  useEffect(() => {
    if (!reaction || reaction === "sleepy") return;
    const timer = setTimeout(
      () => react(undefined),
      reaction === "excited" ? 950 : 740,
    );
    return () => clearTimeout(timer);
  }, [reaction, touch]);
  useEffect(() => {
    if (!moving) {
      drift.set(0);
      return;
    }
    drift.set(0);
    drift.set(
      withRepeat(
        withTiming(1, {
          duration: resting ? 3300 : 1850,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(drift);
  }, [moving, resting, drift]);
  useEffect(() => {
    if (!moving) {
      blink.set(0);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    function close() {
      const once = () =>
        withSequence(
          withTiming(1, { duration: resting ? 250 : 80 }),
          withDelay(50, withTiming(0, { duration: resting ? 300 : 120 })),
        );
      blink.set(
        Math.random() < 0.13
          ? withSequence(once(), withDelay(100, once()))
          : once(),
      );
    }
    function schedule() {
      timer = setTimeout(
        () => {
          close();
          schedule();
        },
        (resting ? 2 : 1) * (3000 + Math.random() * 4000),
      );
    }
    if (autoBlink && mood !== "happy" && mood !== "celebrating") schedule();
    return () => clearTimeout(timer);
  }, [moving, autoBlink, resting, mood, blink]);
  useEffect(() => {
    const requested = lastBlink.current !== blinkSignal;
    lastBlink.current = blinkSignal;
    if (moving && (requested || expression === "blinking"))
      blink.set(
        withSequence(
          withTiming(1, { duration: 80 }),
          withDelay(50, withTiming(0, { duration: 120 })),
        ),
      );
  }, [blinkSignal, blink, moving, expression]);
  const gx = gazeTarget?.x ?? 0,
    gy = gazeTarget?.y ?? 1;
  useEffect(() => {
    const listening =
        mood === "listening" ||
        mood === "speaking" ||
        mood === "surprised" ||
        mood === "excited",
      thinking = mood === "thinking";
    const spring = { duration: 185, dampingRatio: 0.92 };
    x.set(
      withSpring(
        listening
          ? Math.max(-1, Math.min(1, gx)) * (isSpeaking ? 9 : 14)
          : thinking
            ? -11
            : 0,
        spring,
      ),
    );
    y.set(
      withSpring(
        listening
          ? Math.max(-1, Math.min(1, gy)) * 13
          : thinking
            ? -10
            : mood === "curious"
              ? 4
              : 0,
        spring,
      ),
    );
    if (mood !== "idle" || !moving) return;
    const timer = setInterval(
      () =>
        x.set(
          withSequence(
            withTiming(Math.random() < 0.5 ? -9 : 9, { duration: 220 }),
            withDelay(520, withTiming(0)),
          ),
        ),
      9400,
    );
    return () => clearInterval(timer);
  }, [gx, gy, mood, moving, x, y, isSpeaking]);
  useEffect(() => {
    if (speechBeat) return;
    speech.set(
      moving && (isSpeaking || mood === "speaking")
        ? withRepeat(
            withSequence(
              withTiming(0.8, { duration: 130 }),
              withTiming(0.12, { duration: 170 }),
              withTiming(1, { duration: 215 }),
              withTiming(0, { duration: 240 }),
            ),
            -1,
            false,
          )
        : withTiming(0, { duration: 140 }),
    );
    return () => cancelAnimation(speech);
  }, [isSpeaking, moving, mood, speech, speechBeat]);
  useEffect(() => {
    const thinking = mood === "thinking";
    turn.set(
      withTiming(
        mood === "curious"
          ? 12
          : mood === "confused"
            ? -10
            : thinking
              ? -6
              : mood === "speaking"
                ? gx * 6
                : mood === "listening"
                  ? gx * 4
                  : 0,
        { duration: thinking ? 780 : 300 },
      ),
    );
    squash.set(
      withTiming(resting ? 0.93 : mood === "listening" ? 1.04 : 1, {
        duration: 300,
      }),
    );
  }, [turn, squash, resting, mood, gx]);
  useEffect(() => {
    if (!moving) {
      jump.set(0);
      return;
    }
    const bounce = () =>
      withSequence(
        withTiming(1, {
          duration:
            mood === "surprised" ? 100 : mood === "celebrating" ? 205 : 155,
        }),
        withSpring(0, { duration: 320, dampingRatio: 0.68 }),
      );
    if (mood === "excited") jump.set(withSequence(bounce(), bounce()));
    else if (["happy", "celebrating", "surprised"].includes(mood))
      jump.set(bounce());
    else jump.set(withTiming(0, { duration: 160 }));
  }, [mood, moving, jump]);
  useEffect(() => {
    if (firstLetter && moving)
      jump.set(
        withSequence(withTiming(0.32, { duration: 130 }), withSpring(0)),
      );
  }, [firstLetter, moving, jump]);
  const body = useAnimatedStyle(() => {
    const amount = jump.value;
    const celebrating = mood === "celebrating";
    const scale = squash.value * (1 + drift.value * (resting ? 0.012 : 0.022));
    return {
      transform: [
        {
          translateY:
            -drift.value * (mood === "listening" ? 2 : 5) -
            speech.value * 4 -
            amount * (celebrating ? 14 : 8),
        },
        {
          rotate:
            turn.value +
            speech.value * 3 +
            (celebrating ? 10 : 3) * amount +
            "deg",
        },
        {
          scale: scale * (1 + (mood === "surprised" ? -0.09 : 0.035) * amount),
        },
        { scaleY: 1 + 0.018 * speech.value + 0.06 * amount },
      ],
    };
  });
  function tap() {
    const now = Date.now();
    const double = now - lastTap.current < 300;
    lastTap.current = double ? 0 : now;
    react(double ? "excited" : "happy");
    H.impactAsync(H.ImpactFeedbackStyle.Light).catch(() => {});
    onReact?.();
  }
  const eyes = { mood, blink, speech, x, y, resting };
  return (
    <Pressable
      disabled={!interactive}
      accessible={interactive}
      accessibilityRole="button"
      accessibilityLabel="Play with Trail"
      onPressIn={() => {
        held.current = false;
        touched((v) => v + 1);
      }}
      onLongPress={() => {
        held.current = true;
        lastTap.current = 0;
        react("sleepy");
      }}
      onPressOut={() => {
        if (held.current) {
          held.current = false;
          react("happy");
        }
      }}
      onPress={tap}
    >
      <Animated.View style={[{ width: size, height: size }, body]}>
        <Image
          source={require("../assets/trail-mascot-body.png")}
          style={[StyleSheet.absoluteFill, { width: size, height: size }]}
          resizeMode="contain"
          onLoadEnd={onLoadEnd}
          accessible={false}
        />
        <Svg
          width={size}
          height={size}
          viewBox="0 0 1254 1254"
          pointerEvents="none"
        >
          <Eye {...eyes} />
          <Eye right {...eyes} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
