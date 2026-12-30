import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  PanResponder,
  useWindowDimensions,
  Keyboard,
} from "react-native";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import { B, T, useT } from "./ui";
import {
  allowed,
  calendarGrid,
  civil,
  formatDate,
  intersects,
  key,
  localDate,
  parseDate,
  presets,
  selectEnd,
  yearKey,
  type Period,
} from "./dateSelection";
export { readable } from "./calendar";
export { formatDate } from "./dateSelection";

type Single = {
  value: string;
  set: (date: string) => void;
  label: string;
  empty?: string;
  min?: string;
  max?: string;
  yesterday?: boolean;
};
type Range = {
  from: string;
  to: string;
  set: (range: Period) => void;
  label?: string;
};
export function DatePicker(props: Single) {
  return <Picker {...props} />;
}
export function DateRangePicker(props: Range) {
  return <Picker {...props} />;
}
function summary({ from, to }: Period, range: boolean) {
  if (!range) return formatDate(from);
  if (!from && !to) return "";
  return (
    (from ? formatDate(from, true) : "Any start") +
    " – " +
    (to ? formatDate(to, true) : "Any end")
  );
}
function Picker(props: Single | Range) {
  const t = useT(),
    [visible, show] = useState(false);
  const range = "from" in props,
    label = props.label || "Date range";
  const value = range
    ? { from: props.from, to: props.to }
    : { from: props.value, to: "" };
  const caption =
    summary(value, range) || (range ? "Any date" : props.empty || "Unknown");
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ", " + caption}
        onPress={() => {
          Keyboard.dismiss();
          show(true);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 16,
          gap: 14,
          backgroundColor: t.paper,
          borderRadius: 21,
        }}
      >
        <CalendarDays size={22} color={t.link} />
        <View style={{ flex: 1, gap: 3 }}>
          <T size={12} muted>
            {label}
          </T>
          <T size={16}>{caption}</T>
        </View>
        <ChevronDown color={t.sub} size={18} />
      </Pressable>
      {visible && (
        <CalendarSheet
          initial={value}
          range={range}
          label={label}
          min={range ? undefined : props.min}
          max={range ? undefined : props.max}
          yesterday={!range && props.yesterday}
          cancel={() => show(false)}
          confirm={(v) => {
            show(false);
            if ("from" in props) props.set(v);
            else props.set(v.from);
          }}
        />
      )}
    </>
  );
}

const monthName = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC",
  calendar: "gregory",
  month: "long",
});
const monthShort = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC",
  calendar: "gregory",
  month: "short",
});
const weekday = new Intl.DateTimeFormat(undefined, {
  timeZone: "UTC",
  calendar: "gregory",
  weekday: "short",
});
const weekdays = Array.from({ length: 7 }, (_, i) =>
  weekday.format(civil(2023, 1, i + 1)),
);
type Mode = "days" | "months" | "years";
function CalendarSheet({
  initial,
  label,
  range,
  min = "0001",
  max = "9999-12-31",
  yesterday,
  cancel,
  confirm,
}: {
  initial: Period;
  label: string;
  range: boolean;
  min?: string;
  max?: string;
  yesterday?: boolean;
  cancel: () => void;
  confirm: (v: Period) => void;
}) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    reduce = useReducedMotion(),
    { height, fontScale, width } = useWindowDimensions();
  const [today] = useState(() => localDate()),
    [draft, set] = useState(initial);
  const [endpoint, pick] = useState<"from" | "to">(
    initial.from && !initial.to && range ? "to" : "from",
  );
  const [cursor, focus] = useState(() =>
    parseDate(
      initial.from ||
        initial.to ||
        (today < min ? min : today > max ? max : today),
    ),
  );
  const [mode, view] = useState<Mode>("days"),
    [direction, slide] = useState(0);
  const y = cursor.getUTCFullYear(),
    m = cursor.getUTCMonth() + 1,
    ym = key(cursor).slice(0, 7),
    decade = y - (y % 10);
  const ink = t.link,
    blue = "#2162CE",
    surface = t.paper.slice(0, 7);
  const side = Math.min(
    (Math.min(width - safe.left - safe.right, 510) - 24) / 7,
    Math.max(38, 34 * fontScale),
  );
  const selectable = (v: string) => allowed(v, min, max);
  function go(d: Date, next: Mode, dir = 0) {
    focus(d);
    view(next);
    slide(dir);
  }
  function choose(v: string) {
    if (!selectable(v)) return;
    H.selectionAsync().catch(() => {});
    if (range && endpoint === "to") {
      set(draft.from ? selectEnd(draft.from, v) : { from: "", to: v });
      pick("from");
    } else {
      set({ from: v, to: "" });
      if (range) pick("to");
    }
    go(parseDate(v), "days");
  }
  const target = (n: number) =>
    mode === "years"
      ? civil(Math.max(1, decade + n * 10), 1)
      : mode === "months"
        ? civil(y + n, m)
        : civil(y, m + n);
  function canMove(n: number) {
    const next = target(n),
      year = next.getUTCFullYear();
    if (year < 1 || year > 9999) return false;
    if (mode === "years")
      return (
        !(n < 0 && decade === 0) &&
        year <= Number(max.slice(0, 4)) &&
        year + 9 >= Number(min.slice(0, 4))
      );
    return intersects(key(next).slice(0, mode === "months" ? 4 : 7), min, max);
  }
  function move(n: number) {
    if (canMove(n)) go(target(n), mode, n);
  }
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 40) move(g.dx < 0 ? 1 : -1);
    },
  });
  function arrow(n: number) {
    const Icon = n === 1 ? ChevronRight : ChevronLeft;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          (n === 1 ? "Next " : "Previous ") +
          (mode === "years" ? "decade" : mode === "months" ? "year" : "month")
        }
        disabled={!canMove(n)}
        onPress={() => move(n)}
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: canMove(n) ? 1 : 0.25,
        }}
      >
        <Icon color={ink} size={22} />
      </Pressable>
    );
  }
  function heading(text: string, next: Mode) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          "Choose " + (next === "months" ? "month" : "year") + ", " + text
        }
        onPress={() => go(cursor, next)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 44,
          flexShrink: 1,
          gap: 2,
        }}
      >
        <Text
          style={{
            color: t.ink,
            fontSize: 17,
            fontWeight: "600",
            flexShrink: 1,
          }}
        >
          {text}
        </Text>
        <ChevronDown size={14} color={t.sub} />
      </Pressable>
    );
  }
  const days = mode === "days";
  const values = days
    ? calendarGrid(y, m)
    : mode === "months"
      ? Array.from({ length: 12 }, (_, i) => key(civil(y, i + 1)).slice(0, 7))
      : Array.from({ length: 10 }, (_, i) =>
          decade + i ? yearKey(decade + i) : "",
        );
  const yesterdayDate = parseDate(today);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const valid =
    (!draft.from || selectable(draft.from)) &&
    (!draft.to || selectable(draft.to));
  const preview = summary(draft, range);
  const enter =
    direction > 0
      ? FadeInRight.duration(185).withInitialValues({
          transform: [{ translateX: 34 }],
        })
      : direction < 0
        ? FadeInLeft.duration(185).withInitialValues({
            transform: [{ translateX: -34 }],
          })
        : FadeIn.duration(150);
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType={reduce ? "none" : "slide"}
      onRequestClose={cancel}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#00000058",
          justifyContent: "flex-end",
          paddingHorizontal: Math.max(safe.left, safe.right),
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss calendar"
          style={{ flex: 1 }}
          onPress={cancel}
        />
        <View
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 510,
            maxHeight: height - safe.top - 8,
            backgroundColor: surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 12,
            paddingBottom: safe.bottom + 10,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 38,
              height: 4,
              borderRadius: 3,
              backgroundColor: t.line,
              marginVertical: 10,
            }}
          />
          <ScrollView
            contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ paddingHorizontal: 6, gap: 3 }}>
              <T muted size={14}>
                {label}
              </T>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  fontSize: range ? 19 : 22,
                  fontWeight: "700",
                  color: t.ink,
                }}
              >
                {preview || (range ? "Choose a range" : "Choose a date")}
              </Text>
            </View>
            {range && (
              <View style={{ flexDirection: "row", gap: 7 }}>
                {(["from", "to"] as const).map((k) => (
                  <B
                    key={k}
                    active={endpoint === k}
                    on={() => {
                      pick(k);
                      if (draft[k]) go(parseDate(draft[k]), "days");
                    }}
                  >
                    {k === "from" ? "Start" : "End"}
                  </B>
                ))}
              </View>
            )}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              {arrow(-1)}
              {days && heading(monthName.format(cursor), "months")}
              {mode === "years" ? (
                <T size={17}>
                  {Math.max(1, decade)} – {decade + 9}
                </T>
              ) : (
                heading(String(y), "years")
              )}
              {arrow(1)}
            </View>
            <View {...swipe.panHandlers} style={{ overflow: "hidden" }}>
              <Animated.View
                key={mode + (mode === "years" ? decade : ym)}
                entering={reduce ? undefined : enter}
                style={{ flexDirection: "row", flexWrap: "wrap" }}
              >
                {days &&
                  weekdays.map((w, i) => (
                    <Text
                      key={i}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={{
                        width: "14.285%",
                        textAlign: "center",
                        color: t.sub,
                        fontSize: 12,
                        paddingVertical: 5,
                      }}
                    >
                      {w}
                    </Text>
                  ))}
                {values.map((v, i) => {
                  const disabled =
                    !v || !(days ? selectable(v) : intersects(v, min, max));
                  const active =
                    !!v && (draft.from.startsWith(v) || draft.to.startsWith(v));
                  const between =
                    days &&
                    draft.from &&
                    draft.to &&
                    v > draft.from &&
                    v < draft.to;
                  const current = !!v && today.startsWith(v);
                  const faded = days && !v.startsWith(ym);
                  const caption = !v
                    ? ""
                    : days
                      ? Number(v.slice(-2))
                      : mode === "months"
                        ? monthShort.format(parseDate(v))
                        : Number(v);
                  return (
                    <Pressable
                      key={v || i}
                      accessible={!!v}
                      accessibilityRole="button"
                      accessibilityLabel={
                        formatDate(v) + (current ? ", current" : "")
                      }
                      accessibilityState={{ selected: active, disabled }}
                      disabled={disabled}
                      onPress={() => {
                        if (days) choose(v);
                        else
                          go(
                            parseDate(v),
                            mode === "years" ? "months" : "days",
                          );
                      }}
                      style={({ pressed }) => ({
                        width: days ? "14.285%" : "33.33%",
                        minHeight: days ? Math.max(44, side + 4) : 54,
                        justifyContent: "center",
                        alignItems: "center",
                        opacity: disabled ? 0.25 : pressed ? 0.65 : 1,
                      })}
                    >
                      {!!between && (
                        <Animated.View
                          entering={reduce ? undefined : FadeIn.duration(150)}
                          style={{
                            position: "absolute",
                            width: "100%",
                            height: side,
                            backgroundColor: t.dark ? "#183966" : "#E1EDFF",
                          }}
                        />
                      )}
                      <Animated.View
                        key={active ? "selected" : "normal"}
                        entering={
                          !reduce && active
                            ? ZoomIn.springify().damping(20).stiffness(270)
                            : undefined
                        }
                        style={{
                          width: days ? side : "90%",
                          minHeight: side,
                          borderRadius: days ? side / 2 : 15,
                          backgroundColor: active ? blue : "transparent",
                          borderWidth: current && !active ? 1 : 0,
                          borderColor: ink,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          adjustsFontSizeToFit
                          numberOfLines={1}
                          style={{
                            color: active ? "white" : faded ? t.sub : t.ink,
                            opacity: faded && !active ? 0.74 : 1,
                            fontSize: 15,
                            fontWeight: active || current ? "700" : "500",
                          }}
                        >
                          {caption}
                        </Text>
                      </Animated.View>
                    </Pressable>
                  );
                })}
              </Animated.View>
            </View>
            {!days && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {mode === "years" &&
                  intersects(today.slice(0, 4), min, max) && (
                    <B on={() => go(parseDate(today), "years")}>Current year</B>
                  )}
                <B on={() => go(cursor, "days")}>Calendar</B>
              </View>
            )}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {range ? (
                presets(today).map((p) => (
                  <B
                    key={p.label}
                    on={() => {
                      set({ from: p.from, to: p.to });
                      pick("from");
                      go(parseDate(p.from), "days");
                    }}
                  >
                    {p.label}
                  </B>
                ))
              ) : (
                <>
                  {selectable(today) && <B on={() => choose(today)}>Today</B>}
                  {yesterday && selectable(key(yesterdayDate)) && (
                    <B on={() => choose(key(yesterdayDate))}>Yesterday</B>
                  )}
                </>
              )}
              {selectable(ym) && (
                <B on={() => choose(ym)}>
                  {monthShort.format(cursor)} {y} only
                </B>
              )}
              {selectable(yearKey(y)) && (
                <B on={() => choose(yearKey(y))}>{y} only</B>
              )}
            </ScrollView>
          </ScrollView>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 4,
              justifyContent: "space-between",
              paddingTop: 6,
            }}
          >
            <B on={cancel}>Cancel</B>
            <B
              on={() => {
                set({ from: "", to: "" });
                pick("from");
              }}
            >
              {range ? "Reset" : "Clear"}
            </B>
            {valid && (
              <B active on={() => confirm(draft)}>
                {range ? "Apply" : "Done"}
              </B>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
