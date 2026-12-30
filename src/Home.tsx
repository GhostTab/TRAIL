import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  Switch,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  useReducedMotion,
  useAnimatedScrollHandler,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowUpRight } from "lucide-react-native";
import * as H from "expo-haptics";
import { GlassButton } from "./GlassButton";
import { TrailMascot, useForeground, type Expression } from "./TrailMascot";
import { TrailDialogue } from "./TrailDialogue";
import { MemoryDrop } from "./MemoryDrop";
import { dropOrder, greeting, timeline, type Moment } from "./homeTrail";
import { TrailCell, TrailMoment, PathContext } from "./TrailTimeline";

import { photo, useT } from "./ui";
import type { Memory, Point, repository } from "./store";

const TimelineList = Animated.createAnimatedComponent(FlatList<Moment>);
type Props = {
  active: boolean;
  repo: ReturnType<typeof repository>;
  memories: Memory[];
  places: Point[];
  name: string;
  day: string;
  hour: number;
  fresh?: string;
  draft: boolean;
  add: (category?: string, date?: string) => void;
  open: (id: string) => void;
};
const suggestions = [
  ["A moment from today", "Place"],
  ["A concert or event", "Concert"],
  ["A favorite place", "Place"],
  ["Something special", "Other"],
];
function pickPhoto(order: Memory[], excluded: string[]) {
  for (const memory of order) {
    if (excluded.includes(memory.id)) continue;
    const cover = memory.photos.find((id) => photo(id).exists);
    if (cover) return { memory, cover };
  }
}

export default function Home({
  active,
  repo,
  memories,
  places,
  name,
  day,
  hour,
  fresh,
  draft,
  add,
  open,
}: Props) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    { height, width } = useWindowDimensions();
  const reduce = useReducedMotion(),
    foreground = useForeground(),
    visible = active && foreground;
  const rows = useMemo(() => timeline(memories, day), [day, memories]);
  const locations = useMemo(
    () => new Map(places.map((p) => [p.id, p.name])),
    [places],
  );
  const empty = !rows.length;
  const [disabled, disable] = useState(() => repo.get("dropOff") === "1");
  const [excluded, exclude] = useState<string[]>([]);
  const [dismissed, dismiss] = useState(false);
  const [revealed, show] = useState("");
  const [selected, select] = useState("");
  const candidates = useMemo(
    () =>
      disabled || dismissed
        ? []
        : dropOrder(
            memories,
            day,
            JSON.parse(repo.get("dropHistory") || "[]"),
            JSON.parse(repo.get("recentViews") || "{}"),
          ),
    [repo, disabled, dismissed, day, memories],
  );
  const drop = useMemo(() => {
    const current = candidates.find((m) => m.id === selected);
    return pickPhoto(current ? [current, ...candidates] : candidates, excluded);
  }, [selected, candidates, excluded]);
  const id = drop?.memory.id;
  const clear = !!id && revealed === id;
  const another = useMemo(
    () => (clear && id ? pickPhoto(candidates, [...excluded, id]) : undefined),
    [clear, id, candidates, excluded],
  );
  useEffect(() => {
    if (!visible || !id) return;
    const pin = requestAnimationFrame(() => select(id));
    const history: string[] = JSON.parse(repo.get("dropHistory") || "[]");
    if (history[0] !== id)
      repo.set(
        "dropHistory",
        JSON.stringify([id, ...history.filter((x) => x !== id)].slice(0, 32)),
      );
    return () => cancelAnimationFrame(pin);
  }, [repo, visible, id]);
  const list = useRef<FlatList<Moment>>(null);
  const [seen] = useState(() => new Set<string>());
  const [positions] = useState(() => new Map<string, number>());
  const scroll = useSharedValue(0),
    speechBeat = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.value = e.contentOffset.y;
  });
  const [activity, wake] = useState(0);
  const [typing, type] = useState(!reduce);
  const [message, say] = useState("");
  const [anticipating, anticipate] = useState(false);
  const [celebration, celebrate] = useState<string>();
  const [milestone, visit] = useState<number>();
  const [visited] = useState(() => new Set<string>());
  const [headerHeight, header] = useState(96);
  const [dropTop, measureDrop] = useState(104);
  const lastMoment = useRef(0);
  const lastSave = useRef("");
  const retries = useRef(0);
  const finish = useCallback(() => type(false), []);
  const focus = useCallback(
    (key: string, y: number) => {
      if (
        !visible ||
        visited.has(key) ||
        Date.now() - lastMoment.current < 18000 ||
        y < height
      )
        return;
      visited.add(key);
      lastMoment.current = Date.now();
      visit(y);
    },
    [height, visible, visited],
  );
  const context = useMemo(
    () => ({ scroll, height: height - safe.top - 112, seen, positions, focus }),
    [scroll, height, safe.top, seen, positions, focus],
  );
  useEffect(() => {
    if (milestone === undefined) return;
    const timeout = setTimeout(() => visit(undefined), 2500);
    return () => clearTimeout(timeout);
  }, [milestone]);
  useEffect(() => {
    if (!visible || !fresh || fresh === lastSave.current) return;
    const index = rows.findIndex((row) => row.memory.id === fresh);
    if (index < 0) return;
    const frame = requestAnimationFrame(() => {
      lastSave.current = fresh;
      if (index === 0)
        list.current?.scrollToOffset({ offset: 0, animated: !reduce });
      else
        list.current?.scrollToIndex({
          index,
          viewPosition: 0.35,
          animated: !reduce,
        });
      celebrate(fresh);
      visit(undefined);
      say(
        rows.length === 1
          ? "Your trail begins here."
          : "A new moment on your trail.",
      );
      type(!reduce);
    });
    return () => cancelAnimationFrame(frame);
  }, [fresh, visible, rows, reduce]);
  useEffect(() => {
    if (!celebration) return;
    const timer = setTimeout(() => {
      celebrate(undefined);
      say("");
      type(false);
    }, 2900);
    return () => clearTimeout(timer);
  }, [celebration]);
  useEffect(() => {
    if (!anticipating) return;
    const timer = setTimeout(() => anticipate(false), reduce ? 0 : 400);
    return () => clearTimeout(timer);
  }, [anticipating, reduce]);
  const reveal = useCallback(() => {
    if (!id || clear) return;
    H.selectionAsync().catch(() => {});
    select(id);
    show(id);
    anticipate(true);
    say("A moment from your trail.");
    type(!reduce);
  }, [id, clear, reduce]);
  function skipDrop() {
    if (!id) return;
    exclude((prev) => (prev.includes(id) ? prev : [...prev, id]));
    show("");
    select("");
    say("");
    settle(reduce);
    type(!reduce);
  }
  function toggleDrop(enabled: boolean) {
    repo.set("dropOff", enabled ? "" : "1");
    disable(!enabled);
    dismiss(false);
    exclude([]);
    say("");
    show("");
  }
  useEffect(() => {
    if (!message || celebration || typing) return;
    const timer = setTimeout(() => say(""), 3400);
    return () => clearTimeout(timer);
  }, [message, celebration, typing]);
  const [ready, settle] = useState(reduce);
  useEffect(() => {
    if (ready || !visible || typing) return;
    const timer = setTimeout(() => settle(true), 420);
    return () => clearTimeout(timer);
  }, [typing, visible, ready]);
  const [anchor, setAnchor] = useState<{ id: string; y: number }>();
  useEffect(() => {
    if (!celebration) return;
    let attempts = 0;
    const timer = setInterval(() => {
      const y = positions.get(celebration);
      if (y !== undefined) {
        setAnchor({ id: celebration, y });
        clearInterval(timer);
      } else if (++attempts > 20) clearInterval(timer);
    }, 65);
    return () => clearInterval(timer);
  }, [celebration, positions]);
  const rowY = celebration
    ? anchor?.id === celebration
      ? anchor.y
      : undefined
    : milestone;
  const byDrop =
    !!drop &&
    ready &&
    rowY === undefined &&
    !celebration &&
    (!clear || anticipating);
  const aimY =
    rowY !== undefined ? rowY + 44 : byDrop ? dropTop + 37 : headerHeight / 2;
  const aimX =
    rowY !== undefined
      ? 23
      : byDrop
        ? width - safe.left - safe.right - 102
        : 54;
  const diameter = rowY !== undefined ? 48 : byDrop ? 62 : empty ? 100 : 78;
  const px = useSharedValue(54),
    py = useSharedValue(48),
    scale = useSharedValue(0.78),
    arc = useSharedValue(1);
  useEffect(() => {
    const timing = { duration: 520 };
    px.set(withDelay(90, withTiming(aimX, timing)));
    py.set(withDelay(90, withTiming(aimY, timing)));
    scale.set(withTiming(diameter / 100, { duration: 340 }));
    arc.set(0);
    arc.set(withTiming(1, { duration: 640 }));
  }, [aimX, aimY, diameter, arc, px, py, scale]);
  const movement = useAnimatedStyle(() => {
    const y = py.value - scroll.value - Math.sin(arc.value * Math.PI) * 13;
    return {
      opacity: Math.min(
        1,
        Math.max(0, (y - 10) / 26),
        Math.max(0, (height - safe.top - 108 - y) / 40),
      ),
      transform: [
        { translateX: px.value - 50 },
        { translateY: y - 50 },
        { scale: scale.value },
      ],
    };
  });
  const mood: Expression = celebration
    ? "celebrating"
    : anticipating
      ? "thinking"
      : byDrop
        ? "curious"
        : typing
          ? "speaking"
          : rowY !== undefined
            ? "curious"
            : "idle";
  const question =
    message ||
    (empty
      ? "What would you like to remember?"
      : drop && !clear
        ? "Remember this day?"
        : greeting(hour, name));
  const intro = empty
    ? name
      ? "Hey, " + name + "!"
      : "Hey there!"
    : !message && drop && !clear
      ? greeting(hour, name)
      : "";
  function tap() {
    wake((v) => v + 1);
    if (empty) {
      say("What happened today?");
      type(!reduce);
      return;
    }
    if (drop && !clear) {
      reveal();
      list.current?.scrollToOffset({ offset: 0, animated: !reduce });
      return;
    }
    list.current?.scrollToOffset({ offset: 0, animated: !reduce });
    visit(undefined);
    say("Anything you’d like to remember today?");
    type(!reduce);
  }
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    retries.current = 0;
    return () => clearTimeout(retry.current);
  }, [rows, visible]);
  const render = useCallback(
    ({ item }: { item: Moment }) => (
      <TrailMoment
        row={item}
        open={open}
        last={item.index === rows.length - 1}
        location={locations.get(item.memory.place || "")}
      />
    ),
    [locations, open, rows.length],
  );
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: t.bg }}
      edges={["left", "right", "top"]}
    >
      <Animated.View
        entering={FadeIn.duration(320).reduceMotion(ReduceMotion.System)}
        style={{ flex: 1 }}
        onTouchStart={() => wake((n) => n + 1)}
      >
        <LinearGradient
          pointerEvents="none"
          colors={
            t.dark ? ["#15244070", "#15244000"] : ["#DCEBFFAA", "#DCEBFF00"]
          }
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: -safe.top,
            height: 280,
          }}
        />
        <PathContext.Provider value={context}>
          <TimelineList
            ref={list}
            data={rows}
            keyExtractor={(r) => r.memory.id}
            renderItem={render}
            CellRendererComponent={TrailCell}
            onScroll={onScroll}
            scrollEventThrottle={16}
            initialNumToRender={6}
            maxToRenderPerBatch={7}
            windowSize={7}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              if (retries.current++ >= 5) return;
              list.current?.scrollToOffset({
                offset: index * averageItemLength,
                animated: false,
              });
              clearTimeout(retry.current);
              retry.current = setTimeout(() => {
                if (index < rows.length)
                  list.current?.scrollToIndex({
                    index,
                    animated: false,
                    viewPosition: 0.35,
                  });
              }, 170);
            }}
            contentContainerStyle={{ paddingBottom: 140 + safe.bottom }}
            ListFooterComponent={
              empty ? undefined : (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingHorizontal: 20,
                    minHeight: 48,
                  }}
                >
                  <Text style={{ color: t.sub, fontSize: 14 }}>
                    Memory Drop
                  </Text>
                  <Switch
                    accessibilityLabel="Memory Drop"
                    accessibilityHint="Rediscover older memories with photos on Home"
                    value={!disabled}
                    onValueChange={toggleDrop}
                    trackColor={{ true: "#2162CE" }}
                  />
                </View>
              )
            }
            ListHeaderComponent={
              <View>
                <View
                  onLayout={(e) => header(e.nativeEvent.layout.height)}
                  style={{
                    paddingLeft: empty ? 104 : 96,
                    paddingRight: 22,
                    paddingVertical: 18,
                    minHeight: empty ? 154 : 98,
                    justifyContent: "center",
                  }}
                >
                  <TrailDialogue
                    key={question}
                    compact
                    question={question}
                    intro={intro}
                    speaking={typing && visible}
                    finish={finish}
                    speechBeat={speechBeat}
                  />
                </View>
                {empty ? (
                  <View style={{ paddingHorizontal: 21, gap: 22 }}>
                    <GlassButton
                      variant="primary"
                      dark={t.dark}
                      label="Add your first memory"
                      on={() => add()}
                    />
                    <View>
                      {suggestions.map(([label, category], i) => (
                        <Pressable
                          key={label}
                          accessibilityRole="button"
                          onPress={() => add(category, i === 0 ? day : "")}
                          style={({ pressed }) => ({
                            opacity: pressed ? 0.6 : 1,
                            flexDirection: "row",
                            alignItems: "center",
                            minHeight: 60,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderColor: t.line,
                          })}
                        >
                          <Text
                            style={{
                              flex: 1,
                              color: t.ink,
                              fontSize: 14,
                              fontWeight: "500",
                            }}
                          >
                            {label}
                          </Text>
                          <ArrowUpRight color={t.link} size={18} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : (
                  <>
                    {drop && (
                      <View
                        onLayout={(e) => measureDrop(e.nativeEvent.layout.y)}
                      >
                        <MemoryDrop
                          key={drop.memory.id}
                          memory={drop.memory}
                          cover={drop.cover}
                          location={locations.get(drop.memory.place || "")}
                          revealed={clear}
                          reveal={reveal}
                          open={() => open(drop.memory.id)}
                          dismiss={() => {
                            dismiss(true);
                            say("");
                            type(false);
                          }}
                          next={another && !anticipating ? skipDrop : undefined}
                          invalid={skipDrop}
                        />
                      </View>
                    )}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 19,
                        paddingTop: drop ? 18 : 6,
                        paddingBottom: 10,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          fontWeight: "600",
                          fontSize: 19,
                          letterSpacing: -0.35,
                          color: t.ink,
                        }}
                      >
                        Your Trail
                      </Text>
                      {draft && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => add()}
                          style={{ paddingVertical: 12 }}
                        >
                          <Text style={{ color: t.link }}>Resume draft</Text>
                        </Pressable>
                      )}
                    </View>
                  </>
                )}
              </View>
            }
          />
        </PathContext.Provider>
        <Animated.View
          style={[{ position: "absolute", left: 0, top: 0 }, movement]}
        >
          <TrailMascot
            size={100}
            still={!visible}
            interactive={visible}
            expression={mood}
            isSpeaking={typing}
            speechBeat={speechBeat}
            activity={activity}
            gazeTarget={{ x: byDrop ? -0.7 : 0.75, y: byDrop ? 1 : 0.15 }}
            onReact={tap}
          />
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
}
