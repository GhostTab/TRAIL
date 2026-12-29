import React, { useState } from "react";
import { Modal, View, Text, Pressable, ScrollView } from "react-native";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  SlideInDown,
  ReduceMotion,
} from "react-native-reanimated";
import { B, T, useT } from "./ui";
import { months, pad, readable } from "./calendar";
import { Segments } from "./kit";
export { readable } from "./calendar";
export function DatePicker({
  value,
  set,
  label,
  empty = "Unknown",
}: {
  value: string;
  set: (date: string) => void;
  label: string;
  empty?: string;
}) {
  const t = useT(),
    insets = useSafeAreaInsets(),
    [visible, open] = useState(false);
  const [year, Y] = useState(2026),
    [month, M] = useState(1),
    [mode, choose] = useState(0),
    [precision, select] = useState(0);
  function show() {
    const now = new Date(),
      [y, m] = value.split("-").map(Number);
    Y(y || now.getFullYear());
    M(m || now.getMonth() + 1);
    select(value.length === 4 ? 2 : value.length === 7 ? 1 : 0);
    choose(value.length === 4 ? 2 : value.length === 7 ? 1 : 0);
    open(true);
  }
  function commit(date: string) {
    set(date);
    open(false);
  }
  function relative(delta: number) {
    const d = new Date();
    d.setDate(d.getDate() + delta);
    commit(
      [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-"),
    );
  }
  const start = year - (year % 12),
    ym = String(year).padStart(4, "0") + "-" + pad(month);
  const first = new Date(2000, 0, 1);
  first.setFullYear(year, month - 1, 1);
  const last = new Date(first);
  last.setMonth(month, 0);
  function move(n: number) {
    const d = new Date(first);
    d.setMonth(d.getMonth() + n * (mode === 2 ? 144 : mode === 1 ? 12 : 1));
    if (d.getFullYear() > 0 && d.getFullYear() <= 9999) {
      Y(d.getFullYear());
      M(d.getMonth() + 1);
    }
  }
  const heading =
    mode === 2
      ? start + " – " + (start + 11)
      : mode === 1
        ? String(year)
        : readable(ym);
  const ink = t.dark ? "#9EBEFF" : "#205BC3";
  return (
    <>
      <Pressable
        onPress={show}
        accessibilityRole="button"
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 16,
          gap: 14,
          backgroundColor: t.paper,
          borderRadius: 21,
        }}
      >
        <CalendarDays size={22} color={ink} />
        <View style={{ flex: 1, gap: 3 }}>
          <T size={12} muted>
            {label}
          </T>
          <T size={16}>{readable(value) || empty}</T>
        </View>
        <ChevronDown color={t.sub} size={18} />
      </Pressable>
      <Modal
        visible={visible}
        transparent
        onRequestClose={() => open(false)}
        statusBarTranslucent
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "#00000085",
          }}
        >
          <Pressable
            accessibilityLabel="Dismiss calendar"
            style={{ flex: 1 }}
            onPress={() => open(false)}
          />
          <Animated.View
            entering={SlideInDown.duration(290).reduceMotion(
              ReduceMotion.System,
            )}
            style={{
              alignSelf: "center",
              maxWidth: 520,
              width: "100%",
              maxHeight: "92%",
              backgroundColor: t.bg,
              borderTopLeftRadius: 34,
              borderTopRightRadius: 34,
            }}
          >
            <ScrollView
              contentContainerStyle={{
                padding: 16,
                gap: 14,
                paddingBottom: insets.bottom + 20,
              }}
            >
              <View
                style={{
                  alignSelf: "center",
                  height: 4,
                  width: 42,
                  borderRadius: 3,
                  backgroundColor: t.line,
                }}
              />
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <T size={20}>{label}</T>
                <B on={() => open(false)}>Cancel</B>
              </View>
              <Segments
                items={["Day", "Month", "Year"].map((label) => ({ label }))}
                index={precision}
                on={(i) => {
                  select(i);
                  choose(i);
                }}
              />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                {[-1, 0, 1].map((n) => (
                  <Pressable
                    key={n}
                    accessibilityLabel={
                      n < 0 ? "Previous" : n ? "Next" : heading
                    }
                    onPress={() =>
                      n ? move(n) : choose(mode === 2 ? precision : mode + 1)
                    }
                    style={{
                      minWidth: 48,
                      minHeight: 48,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    {n < 0 ? (
                      <ChevronLeft color={ink} />
                    ) : n ? (
                      <ChevronRight color={ink} />
                    ) : (
                      <T size={19}>{heading}</T>
                    )}
                  </Pressable>
                ))}
              </View>
              <Animated.View
                key={heading}
                entering={FadeIn.duration(170).reduceMotion(
                  ReduceMotion.System,
                )}
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  backgroundColor: t.paper,
                  borderRadius: 24,
                  paddingVertical: 10,
                }}
              >
                {!mode &&
                  "SMTWTFS".split("").map((d, i) => (
                    <Text
                      key={i}
                      style={{
                        width: "14.28%",
                        textAlign: "center",
                        paddingVertical: 6,
                        fontSize: 12,
                        color: t.sub,
                      }}
                    >
                      {d}
                    </Text>
                  ))}
                {Array.from(
                  { length: mode ? 12 : first.getDay() + last.getDate() },
                  (_, i) => {
                    const day = i - first.getDay() + 1,
                      num = mode === 2 ? start + i : mode ? i + 1 : day;
                    if (num < 1 || num > 9999)
                      return (
                        <View
                          key={i}
                          style={{ width: mode ? "33.33%" : "14.28%" }}
                        />
                      );
                    const date =
                      mode === 2
                        ? String(num).padStart(4, "0")
                        : mode
                          ? ym.slice(0, 5) + pad(num)
                          : ym + "-" + pad(day);
                    const active = value.startsWith(date);
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={readable(date)}
                        accessibilityState={{ selected: active }}
                        key={i}
                        onPress={() => {
                          if (mode === precision) return commit(date);
                          if (mode === 2) Y(num);
                          else M(num);
                          choose(mode - 1);
                        }}
                        style={{
                          width: mode ? "33.33%" : "14.28%",
                          minHeight: mode ? 56 : 48,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            color: active ? "white" : t.ink,
                            backgroundColor: active ? "#2364D9" : "transparent",
                            textAlign: "center",
                            minWidth: 36,
                            paddingVertical: 9,
                            paddingHorizontal: 4,
                            borderRadius: 20,
                            overflow: "hidden",
                            fontSize: 14,
                            fontWeight: "600",
                          }}
                        >
                          {mode === 1 ? months[i].slice(0, 3) : num}
                        </Text>
                      </Pressable>
                    );
                  },
                )}
              </Animated.View>
              {mode !== 0 && (
                <T muted size={13}>
                  {mode > precision
                    ? "Pick a " +
                      (mode === 2 ? "year" : "month") +
                      " to navigate."
                    : "Choose a " +
                      (mode === 1 ? "month" : "year") +
                      " to save an approximate date."}
                </T>
              )}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 5,
                }}
              >
                <B on={() => relative(0)}>Today</B>
                <B on={() => relative(-1)}>Yesterday</B>
                <B on={() => commit("")}>{empty}</B>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
