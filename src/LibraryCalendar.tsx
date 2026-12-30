import React, { useMemo, useState, useRef } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import {
  ChevronLeft,
  ChevronRight,
  NotebookPen,
  Plus,
  ArrowUpRight,
} from "lucide-react-native";
import { byDate } from "./libraryModel";
import { months, pad, readable } from "./calendar";
import { Message, Thumb, row, tick } from "./LibraryVisuals";
import { Action, IconButton, Sheet } from "./kit";
import { useT } from "./ui";
import type { Memory } from "./store";
export function Calendar({
  detailVisible,
  items,
  month,
  setMonth,
  title,
  open,
  add,
  archived,
}: {
  detailVisible: boolean;
  items: Memory[];
  month: string;
  setMonth: (s: string) => void;
  title: (m: Memory) => string;
  open: (id: string) => void;
  add: (date: string) => void;
  archived: boolean;
}) {
  const t = useT(),
    now = new Date(),
    today =
      now.getFullYear() +
      "-" +
      pad(now.getMonth() + 1) +
      "-" +
      pad(now.getDate());
  const [y, n] = month.split("-").map(Number),
    [day, pick] = useState(""),
    [year, overview] = useState(0);
  const [back, direction] = useState(false),
    x = useRef(0);
  const days = useMemo(() => byDate(items), [items]),
    selected = days.get(day) || [];
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of items) {
      const k = m.date.slice(0, 7);
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  }, [items]);
  function go(delta: number) {
    direction(delta < 0);
    const d = new Date(y, n - 1 + delta, 1);
    setMonth(d.getFullYear() + "-" + pad(d.getMonth() + 1));
    tick();
  }
  const start = new Date(y, n - 1, 1).getDay(),
    length = new Date(y, n, 0).getDate();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 150 }}
    >
      <View style={row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => overview(y)}
          style={{ flex: 1, paddingVertical: 14 }}
        >
          <Text style={{ fontSize: 17, fontWeight: "600", color: t.ink }}>
            {readable(month)} ▾
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMonth(today.slice(0, 7))}
          style={{ paddingVertical: 14 }}
        >
          <Text style={{ color: t.link }}>Today</Text>
        </Pressable>
        <IconButton
          label="Previous month"
          icon={ChevronLeft}
          on={() => go(-1)}
        />
        <IconButton label="Next month" icon={ChevronRight} on={() => go(1)} />
      </View>
      <View style={{ flexDirection: "row" }}>
        {Array.from("SMTWTFS").map((d, i) => (
          <Text
            key={i}
            style={{
              textAlign: "center",
              color: t.sub,
              flex: 1,
              paddingBottom: 6,
            }}
          >
            {d}
          </Text>
        ))}
      </View>
      <Animated.View
        key={month}
        entering={(back ? FadeInLeft : FadeInRight).duration(200)}
        onTouchStart={(e) => (x.current = e.nativeEvent.pageX)}
        onTouchEnd={(e) => {
          const dx = e.nativeEvent.pageX - x.current;
          if (Math.abs(dx) > 55) go(dx < 0 ? 1 : -1);
        }}
        style={{ flexDirection: "row", flexWrap: "wrap" }}
      >
        {Array.from({ length: start + length }, (_, i) => {
          const num = i - start + 1,
            date = month + "-" + pad(num),
            list = days.get(date) || [],
            photo = list.find((m) => m.photos.length)?.photos[0];
          return (
            <View
              key={i}
              style={{ width: "14.2857%", aspectRatio: 0.84, padding: 1.5 }}
            >
              {num > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    readable(date) + ", " + list.length + " memories"
                  }
                  onPress={() => {
                    tick();
                    pick(date);
                  }}
                  style={{
                    flex: 1,
                    borderRadius: 5,
                    backgroundColor: list.length ? t.wash : "transparent",
                    padding: 2,
                  }}
                >
                  {photo && <Thumb id={photo} />}
                  <Text
                    style={{
                      alignSelf: "flex-start",
                      fontSize: 12,
                      fontWeight: "600",
                      color: date === today || photo ? "white" : t.ink,
                      backgroundColor:
                        date === today
                          ? "#2162CE"
                          : photo
                            ? "#0007"
                            : "transparent",
                      borderRadius: 10,
                      overflow: "hidden",
                      paddingHorizontal: 4,
                      paddingVertical: 2,
                    }}
                  >
                    {num}
                  </Text>
                  <View style={{ ...row, marginTop: "auto", gap: 2 }}>
                    {list.some((m) => !m.photos.length) && (
                      <NotebookPen size={12} color={photo ? "white" : t.link} />
                    )}
                    {list.length > 1 && (
                      <Text
                        style={{
                          fontSize: 11,
                          color: photo ? "white" : t.ink,
                          backgroundColor: photo ? "#0008" : "transparent",
                        }}
                      >
                        +{list.length - 1}
                      </Text>
                    )}
                  </View>
                </Pressable>
              )}
            </View>
          );
        })}
      </Animated.View>
      {!counts.get(month) && (
        <Message
          mood="curious"
          text="No memories this month. Try another month or pick a day."
        />
      )}
      {!!year && (
        <Sheet title="Year overview" close={() => overview(0)}>
          <View style={{ ...row, justifyContent: "space-between" }}>
            <IconButton
              label="Previous year"
              icon={ChevronLeft}
              on={() => overview(year - 1)}
            />
            <Text style={{ color: t.ink, fontSize: 18 }}>{year}</Text>
            <IconButton
              label="Next year"
              icon={ChevronRight}
              on={() => overview(year + 1)}
            />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {months.map((name, i) => {
              const k = year + "-" + pad(i + 1);
              return (
                <Pressable
                  accessibilityRole="button"
                  key={name}
                  onPress={() => {
                    setMonth(k);
                    overview(0);
                  }}
                  style={{ width: "33.33%", paddingVertical: 14 }}
                >
                  <Text style={{ color: t.ink }}>{name.slice(0, 3)}</Text>
                  <Text style={{ color: t.link }}>{counts.get(k) || 0}</Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      )}
      {!!day && !detailVisible && (
        <Sheet title={readable(day)} close={() => pick("")}>
          <Message
            mood={selected.length ? "happy" : "curious"}
            text={
              selected.length === 1
                ? "Remember this one?"
                : selected.length
                  ? "You made " + selected.length + " memories that day."
                  : day <= today && !archived
                    ? "Anything you'd like to remember from this day?"
                    : "Nothing saved for this day."
            }
          />
          {selected.map((m) => (
            <View key={m.id} style={row}>
              {!!m.photos.length && (
                <View style={{ width: 42, height: 42 }}>
                  <Thumb id={m.photos[0]} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Action
                  icon={ArrowUpRight}
                  label={title(m)}
                  on={() => {
                    open(m.id);
                  }}
                />
              </View>
            </View>
          ))}
          {!selected.length && day <= today && !archived && (
            <Action
              icon={Plus}
              label="Add a memory"
              on={() => {
                pick("");
                add(day);
              }}
            />
          )}
        </Sheet>
      )}
    </ScrollView>
  );
}
