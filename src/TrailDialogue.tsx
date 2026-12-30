import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  Text,
  View,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import {
  useReducedMotion,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useT } from "./ui";
import { useForeground } from "./TrailMascot";

export function dialogueFrames(intro: string, question: string) {
  const text = intro + question;
  const frames: { end: number; delay: number }[] = [];
  let end = 0;
  // Keep names with combining marks and emoji intact where segmentation is available.
  const segments =
    typeof Intl.Segmenter === "function"
      ? Array.from(
          new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
            text,
          ),
          (part) => part.segment,
        )
      : Array.from(text);
  for (const character of segments) {
    end += character.length;
    const pause =
      end === intro.length
        ? 150
        : /[.!?]/.test(character)
          ? 100
          : /[,;:]/.test(character)
            ? 55
            : 0;
    frames.push({ end, delay: pause + 14 + Math.round(Math.random() * 10) });
  }
  return frames;
}

export function TrailDialogue({
  intro,
  question,
  speaking,
  finish,
  greeted,
  speechBeat,
  compact = false,
  guide = false,
  advanceable = false,
}: {
  intro: string;
  question: string;
  speaking: boolean;
  finish: () => void;
  greeted?: () => void;
  speechBeat: SharedValue<number>;
  compact?: boolean;
  guide?: boolean;
  advanceable?: boolean;
}) {
  const t = useT();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion(),
    active = useForeground();
  const frames = useMemo(
    () => dialogueFrames(intro, question),
    [intro, question],
  );
  const [frame, show] = useState(0);
  const text = intro + question;
  const end =
    speaking && !reduce
      ? (frames[frame - 1]?.end ?? 0)
      : intro.length + question.length;
  useEffect(() => {
    if (!speaking || !active || reduce) {
      speechBeat.set(0);
      return;
    }
    const timer = setTimeout(
      () => {
        if (frame >= frames.length - 1) {
          finish();
          return;
        }
        const start = frames[frame - 1]?.end ?? 0;
        if (
          start === 0 ||
          start === intro.length ||
          /\s/.test(text[start - 1])
        ) {
          const emphasis =
            start === 0 || start === intro.length
              ? 1
              : 0.6 + Math.random() * 0.3;
          speechBeat.set(
            withSequence(
              withTiming(emphasis, { duration: 100 }),
              withTiming(0, { duration: 180 }),
            ),
          );
        }
        if (frames[frame]?.end === intro.length) greeted?.();
        show(frame + 1);
      },
      frames[frame - 1]?.delay ?? 160,
    );
    return () => clearTimeout(timer);
  }, [
    active,
    frame,
    frames,
    finish,
    greeted,
    intro,
    reduce,
    speaking,
    speechBeat,
    text,
  ]);
  useEffect(() => () => speechBeat.set(0), [speechBeat]);
  const typing = speaking && !reduce;
  function line(value: string, start: number, large: boolean) {
    const style = large
      ? {
          fontSize: guide
            ? width < 375
              ? 19
              : 21
            : compact
              ? 17
              : width < 375
                ? 21
                : 25,
          lineHeight: guide ? 28 : compact ? 22 : undefined,
          letterSpacing: guide || compact ? -0.35 : -0.65,
          fontWeight: compact ? ("600" as const) : ("700" as const),
          color: t.ink,
        }
      : {
          fontSize: compact ? 14 : 17,
          fontWeight: "600" as const,
          color: t.link,
        };
    const count = Math.max(0, Math.min(value.length, end - start));
    const cursor = typing && end >= start && end < start + value.length;
    return (
      <View>
        <Text style={[style, { opacity: 0 }]} accessible={false}>
          {value}
        </Text>
        <Text style={[style, StyleSheet.absoluteFill]}>
          {value.slice(0, count)}
          {cursor && (
            <Text style={{ color: t.link, fontWeight: "400" }}>{"\u258f"}</Text>
          )}
        </Text>
      </View>
    );
  }
  return (
    <Pressable
      onPress={finish}
      accessibilityRole={speaking || advanceable ? "button" : "header"}
      accessibilityLabel={[intro, question].filter(Boolean).join(" ")}
      accessibilityHint={
        speaking
          ? "Show the full message"
          : advanceable
            ? "Next sentence"
            : undefined
      }
      style={{
        gap: compact ? 3 : 6,
        justifyContent: "center",
        minHeight: compact ? 48 : 84,
        paddingVertical: 6,
      }}
    >
      {!!intro && line(intro, 0, false)}
      {line(question, intro.length, true)}
    </Pressable>
  );
}
