import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, FlatList } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { CalendarDays, ChevronDown, Check } from "lucide-react-native";
import { useT, B } from "./ui";
import { Sheet } from "./kit";
import { DateRangePicker, formatDate } from "./DatePicker";
import { readable, pad, months } from "./calendar";
import { localDay } from "./trailStops";
import {
  T,
  Overview,
  Tap,
  Talk,
  Moment,
  Panel,
  row,
  type Context,
} from "./ProfileParts";
import {
  summarize,
  count,
  activity,
  anytime,
  monthDays,
  inPeriod,
  type Summary,
  type Range,
} from "./profileStats";
import type { Memory } from "./store";
import * as Haptics from "expo-haptics";

type Preview = { title: string; items: Memory[] };
export function previews(s: Summary, i: number): Preview {
  return [
    { title: "Memories", items: s.items },
    { title: "Places", items: s.places.flatMap(([, list]) => list) },
    {
      title: "Memories with photos",
      items: s.items.filter((m) => m.photos.length),
    },
  ][i];
}
export function PreviewList({
  value,
  ctx,
  close,
}: {
  value: Preview;
  ctx: Context;
  close: () => void;
}) {
  return (
    <Panel title={value.title} close={close} scroll={false}>
      <FlatList
        data={value.items}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 18, gap: 10 }}
        ListEmptyComponent={<T small>Nothing here for this period.</T>}
        renderItem={({ item }) => <Moment m={item} places={ctx.places} />}
      />
    </Panel>
  );
}
function RangePicker({
  period,
  years,
  apply,
  close,
}: {
  period: Range;
  years: string[];
  apply: (v: Range) => void;
  close: () => void;
}) {
  const today = localDay(),
    [from, start] = useState(period.from),
    [to, end] = useState(period.to);
  const valid = !!from && !!to && from.slice(0, to.length) <= to;
  return (
    <Sheet title="Choose a period" close={close}>
      {[
        ["All time", ""],
        ["This month", today.slice(0, 7)],
        ["This year", today.slice(0, 4)],
        ...years
          .filter((y) => y !== today.slice(0, 4))
          .reverse()
          .map((y) => [y, y]),
      ].map(([label, k]) => (
        <B
          key={label}
          active={period.from === k && period.to === k}
          on={() => apply({ from: k, to: k })}
        >
          {label}
        </B>
      ))}
      <T heading>Custom range</T>
      <DateRangePicker
        from={from}
        to={to}
        set={(v) => {
          start(v.from);
          end(v.to);
        }}
      />
      {valid ? (
        <B active on={() => apply({ from, to })}>
          Apply range
        </B>
      ) : (
        <T small>Choose a start and an end in chronological order.</T>
      )}
    </Sheet>
  );
}
function Heatmap({
  s,
  select,
  period,
}: {
  period: Range;
  s: Summary;
  select: (p: Preview) => void;
}) {
  const t = useT(),
    years = Array.from(new Set([...s.days.keys()].map((d) => d.slice(0, 4))));
  const [year, set] = useState(years[years.length - 1]),
    [active, pick] = useState("");
  const palette = t.dark
    ? ["#2a303e", "#466995", "#598ee5", "#94c7ff"]
    : [t.wash, "#c4dcff", "#76a6ec", "#2162CE"];
  if (!year) return null;
  return (
    <View style={{ gap: 10 }}>
      <T heading>Days to remember</T>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={row}
      >
        {years.map((y) => (
          <B compact key={y} active={y === year} on={() => set(y)}>
            {y}
          </B>
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 14 }}
      >
        {months.map((name, i) => {
          const month = year + "-" + pad(i + 1),
            dates = monthDays(month);
          if (
            (period.from && month < period.from.slice(0, 7)) ||
            (period.to && month.slice(0, period.to.length) > period.to)
          )
            return null;
          const start = new Date(month + "-01T00:00:00Z").getUTCDay();
          return (
            <View
              key={month}
              style={{
                gap: 6,
                width: Math.ceil((dates.length + start) / 7) * 23,
              }}
            >
              <T small>{name.slice(0, 3)}</T>
              <View
                style={{
                  height: 161,
                  flexWrap: "wrap",
                  alignContent: "flex-start",
                }}
              >
                {Array.from({ length: start }, (_, j) => (
                  <View key={j} style={{ width: 23, height: 23 }} />
                ))}
                {dates.map((d) => {
                  const outside =
                    (!!period.from && d < period.from) ||
                    (!!period.to && d.slice(0, period.to.length) > period.to);
                  if (outside)
                    return <View key={d} style={{ width: 23, height: 23 }} />;
                  const items = s.days.get(d) || [],
                    n = items.length;
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="button"
                      accessibilityLabel={readable(d) + ", " + count(n)}
                      style={{ width: 23, height: 23, padding: 2 }}
                      onPress={() => {
                        pick(d);
                        select({ title: readable(d), items });
                      }}
                    >
                      <Animated.View
                        layout={LinearTransition}
                        style={{
                          flex: 1,
                          borderRadius: 5,
                          backgroundColor: palette[Math.min(n, 3)],
                          borderColor: t.link,
                          borderWidth: active === d ? 2 : 0,
                        }}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={row}>
        <T small>0</T>
        {palette.map((c) => (
          <View
            key={c}
            style={{
              width: 14,
              height: 14,
              borderRadius: 4,
              backgroundColor: c,
            }}
          />
        ))}
        <T small>3+ memories</T>
      </View>
    </View>
  );
}
export function Journey({
  ctx,
  all,
  close,
  period,
  setPeriod,
}: {
  ctx: Context;
  all: Summary;
  close: () => void;
  period: Range;
  setPeriod: (r: Range) => void;
}) {
  const t = useT(),
    [picker, show] = useState(false),
    [preview, view] = useState<Preview>(),
    [index, focus] = useState(-1),
    [day, pick] = useState<Preview>(),
    [award, celebrate] = useState("");
  const s = useMemo(
    () =>
      period === anytime
        ? all
        : summarize(inPeriod(all.items, period), ctx.places, ctx.likes),
    [all, period, ctx],
  );
  const points = useMemo(() => activity(s, period), [s, period]);
  const max = points.reduce((n, p) => Math.max(n, p[1]), 1),
    chosen = points[index];
  const label = !period.from
    ? "All time"
    : period.from === period.to
      ? formatDate(period.from, true)
      : formatDate(period.from, true) + " – " + formatDate(period.to, true);
  const showActivity =
    s.days.size >= 2 || s.months.size >= 2 || s.years.size >= 2;
  const [more, expand] = useState(false);
  const message = day
    ? day.title + " · " + count(day.items.length)
    : chosen
      ? readable(chosen[0]) + " · " + count(chosen[1])
      : s.insights[0] || count(s.items.length) + " in this period.";
  return (
    <Panel title="Your Journey" close={close}>
      <Tap glass label="Select date range" on={() => show(true)}>
        <View style={row}>
          <CalendarDays color={t.link} size={18} />
          <View style={{ flex: 1 }}>
            <T>{label}</T>
          </View>
          <ChevronDown color={t.link} size={17} />
        </View>
      </Tap>
      {picker && (
        <RangePicker
          period={period}
          years={[...all.years.keys()]}
          close={() => show(false)}
          apply={(v) => {
            setPeriod(v);
            show(false);
            focus(-1);
            pick(undefined);
            celebrate("");
          }}
        />
      )}
      {!s.items.length ? (
        <Talk
          text="No memories in this range. Try another date."
          mood="curious"
        />
      ) : (
        <Animated.View
          key={label}
          entering={FadeIn.duration(370)}
          style={{ gap: 20 }}
        >
          <Overview s={s} on={(i) => view(previews(s, i))} />
          <T heading>Your memories</T>
          <View style={{ gap: 9 }}>
            <T>
              {count(s.days.size, "recorded day", "recorded days")} ·{" "}
              {count(s.albums.size, "collection", "collections")}
            </T>
            <Tap
              label="View favorites"
              on={() => view({ title: "Favorites", items: s.favorites })}
            >
              <Text style={{ color: t.link, paddingVertical: 8 }}>
                {count(s.favorites.length, "favorite", "favorites")} ›
              </Text>
            </Tap>
            {s.first && (
              <>
                <T small>Earliest · {readable(s.first.date)}</T>
                <Moment m={s.first} places={ctx.places} />
              </>
            )}
            {s.latest && s.latest !== s.first && (
              <>
                <T small>Latest · {readable(s.latest.date)}</T>
                <Moment m={s.latest} places={ctx.places} />
              </>
            )}
          </View>
          {showActivity && (
            <>
              <T heading>Memory activity</T>
              {!award && !day && (
                <Talk
                  mood={chosen ? "happy" : "curious"}
                  text={message}
                  x={
                    chosen
                      ? (index / Math.max(1, points.length - 1)) * 2 - 1
                      : 1
                  }
                />
              )}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 5,
                  alignItems: "flex-end",
                  minWidth: "100%",
                }}
              >
                {points.map(([k, n], i) => (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    accessibilityLabel={readable(k) + ", " + count(n)}
                    accessibilityState={{ selected: index === i }}
                    onPress={() => {
                      focus(i);
                      pick(undefined);
                      celebrate("");
                    }}
                    style={{
                      flex: 1,
                      minWidth: k.length === 4 ? 52 : 34,
                      alignItems: "center",
                      gap: 6,
                      paddingTop: 10,
                    }}
                  >
                    <Animated.View
                      layout={LinearTransition.duration(420)}
                      style={{
                        height: Math.max(4, (n / max) * 100),
                        width: 21,
                        borderRadius: 7,
                        overflow: "hidden",
                        opacity: index === i || index < 0 ? 1 : 0.55,
                      }}
                    >
                      <LinearGradient
                        colors={n ? ["#83beff", "#2162ce"] : [t.line, t.line]}
                        style={{ flex: 1 }}
                      />
                    </Animated.View>
                    <T small>
                      {k.length === 10
                        ? k.slice(-2)
                        : k.length === 7
                          ? months[Number(k.slice(-2)) - 1].slice(0, 3)
                          : k}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
              <T small>Based on dates recorded to this level of detail.</T>
              <Heatmap
                period={period}
                s={s}
                select={(p) => {
                  pick(p);
                  view(p);
                  celebrate("");
                }}
              />
              {day && !award && <Talk text={message} mood="happy" />}
            </>
          )}
          {s.items.length > 1 && (
            <>
              <T heading>What you remember</T>
              {s.categories.map(([name, list]) => {
                const pct = list.length / s.items.length;
                return (
                  <Tap
                    key={name}
                    label={name + ", " + count(list.length)}
                    on={() => view({ title: name, items: list })}
                  >
                    <View style={{ gap: 8, minHeight: 44 }}>
                      <View style={row}>
                        <View style={{ flex: 1 }}>
                          <T>{name}</T>
                        </View>
                        <T small>
                          {list.length} · {Math.round(pct * 100)}%
                        </T>
                      </View>
                      <View
                        style={{ backgroundColor: t.wash, borderRadius: 6 }}
                      >
                        <Animated.View
                          layout={LinearTransition.duration(400)}
                          style={{
                            height: 8,
                            borderRadius: 6,
                            backgroundColor: "#2162ce",
                            width: `${pct * 100}%`,
                          }}
                        />
                      </View>
                    </View>
                  </Tap>
                );
              })}
            </>
          )}
          {!!s.places.length && (
            <>
              <T heading>Places that matter</T>
              {s.places.slice(0, more ? undefined : 3).map(([id, list]) => {
                const title = ctx.places.get(id)!.name;
                return (
                  <View key={id}>
                    <T small>
                      {title} · {count(list.length)}
                    </T>
                    <Moment
                      m={list.find((m) => m.photos.length) || list[0]}
                      places={ctx.places}
                      on={() => view({ title, items: list })}
                    />
                  </View>
                );
              })}
              {s.places.length > 3 && (
                <B on={() => expand(!more)}>
                  {more ? "Show less" : "All places"}
                </B>
              )}
            </>
          )}
          {!!s.insights.length && (
            <>
              <T heading>Highlights</T>
              {s.insights.map((v) => (
                <T key={v}>{v}</T>
              ))}
            </>
          )}
          {!period.from && !!s.milestones.length && (
            <>
              <T heading>Milestones</T>
              {s.milestones.map((v) => (
                <Tap
                  key={v}
                  label={v}
                  on={() => {
                    const k = "profile.milestone." + v;
                    if (!ctx.repo.get(k)) {
                      ctx.repo.set(k, "1");
                      celebrate(v);
                      void Haptics.notificationAsync(
                        Haptics.NotificationFeedbackType.Success,
                      ).catch(() => {});
                    } else
                      view({
                        title: v,
                        items: v.includes("concert")
                          ? s.items.filter((m) => m.category === "Concert")
                          : s.items,
                      });
                  }}
                >
                  <View style={{ ...row, minHeight: 44 }}>
                    <Check size={18} color={t.link} />
                    <T>{v}</T>
                  </View>
                </Tap>
              ))}
              {!!award && (
                <Talk
                  mood="celebrating"
                  text={award + " · A moment to remember!"}
                />
              )}
            </>
          )}
        </Animated.View>
      )}
      {preview && (
        <PreviewList value={preview} ctx={ctx} close={() => view(undefined)} />
      )}
    </Panel>
  );
}
