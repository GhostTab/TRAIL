import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Share, AppState } from "react-native";
import Animated, {
  FadeInRight,
  useReducedMotion,
} from "react-native-reanimated";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Share2,
  Pause,
  Play,
} from "lucide-react-native";
import { useT } from "./ui";
import { IconButton } from "./kit";
import { readable } from "./calendar";
import { count, inPeriod, summarize, type Summary } from "./profileStats";
import {
  T,
  Talk,
  Panel,
  Moment,
  Picture,
  row,
  type Context,
} from "./ProfileParts";
export function Recap({
  period,
  all,
  ctx,
  close,
}: {
  period: string;
  all: Summary;
  ctx: Context;
  close: () => void;
}) {
  const t = useT(),
    reduce = useReducedMotion(),
    [step, next] = useState(0),
    [paused, pause] = useState(true);
  const s = useMemo(
    () =>
      summarize(
        inPeriod(all.items, { from: period, to: period }),
        ctx.places,
        ctx.likes,
      ),
    [all, period, ctx],
  );
  const title =
    period.length === 4
      ? "Your " + period + " in moments"
      : "Your " + readable(period);
  const photos = s.items.filter((m) => m.photos.length);
  const frames = [
    {
      line: count(s.items.length) + " from " + readable(period) + ".",
      list: s.items.slice(0, 2),
    },
    ...(photos.length
      ? [
          {
            line: count(s.photos, "photo", "photos") + " to look back on.",
            list: photos.slice(0, 4),
          },
        ]
      : []),
    ...s.places.slice(0, 1).map(([id, list]) => ({
      line: count(list.length) + " at " + ctx.places.get(id)!.name + ".",
      list: list.slice(0, 3),
    })),
    ...s.categories.slice(0, 1).map(([k, list]) => ({
      line: k + " · " + count(list.length),
      list: list.slice(0, 3),
    })),
    ...(s.favorites.length
      ? [
          {
            line:
              count(s.favorites.length, "favorite", "favorites") +
              " from this chapter.",
            list: s.favorites.slice(0, 3),
          },
        ]
      : []),
    { line: "Every memory leaves a trail.", list: s.latest ? [s.latest] : [] },
  ];
  const last = step === frames.length - 1,
    frame = frames[step];
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") pause(true);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (paused || last) return;
    const id = setTimeout(() => next((i) => i + 1), 6500);
    return () => clearTimeout(id);
  }, [paused, last, step]);
  return (
    <Panel title={title} close={close}>
      <View style={{ ...row, gap: 4 }}>
        {frames.map((_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRadius: 4,
              height: 4,
              backgroundColor: i <= step ? t.accent : t.line,
            }}
          />
        ))}
      </View>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <IconButton
          icon={ChevronLeft}
          label="Previous"
          on={() => next(Math.max(0, step - 1))}
        />
        <IconButton
          icon={paused || last ? Play : Pause}
          label={last ? "Replay" : paused ? "Play" : "Pause"}
          on={() => {
            if (last) next(0);
            pause(last ? false : !paused);
          }}
        />
        <T small>
          {step + 1} / {frames.length}
        </T>
        <IconButton
          icon={Share2}
          label="Share this summary"
          on={() => {
            pause(true);
            void Share.share({ message: title + "\n" + frame.line }).catch(
              () => {},
            );
          }}
        />
        <IconButton
          icon={last ? RotateCcw : ChevronRight}
          label={last ? "Start over" : "Next"}
          on={() => next(last ? 0 : step + 1)}
        />
      </View>
      <Animated.View
        key={step}
        entering={reduce ? undefined : FadeInRight.duration(320)}
        style={{ gap: 16 }}
      >
        <Talk
          text={frame.line}
          mood={last ? "celebrating" : step ? "happy" : "excited"}
        />
        {photos.length && step === 1 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {frame.list.map((m) => (
              <View
                key={m.id}
                style={{
                  width: frame.list.length === 1 ? "100%" : "48%",
                  aspectRatio: 0.9,
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <Picture id={m.photos[0]} />
              </View>
            ))}
          </View>
        ) : (
          frame.list.map((m) => <Moment key={m.id} m={m} places={ctx.places} />)
        )}
        {last && (
          <Text style={{ fontSize: 17, color: t.link, fontWeight: "600" }}>
            {count(s.items.length)} ·{" "}
            {count(s.places.length, "place", "places")} ·{" "}
            {count(s.photos, "photo", "photos")}
          </Text>
        )}
      </Animated.View>
    </Panel>
  );
}
