import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  View,
  useWindowDimensions,
  Text,
  Pressable,
  FlatList,
  GestureResponderEvent,
  StyleSheet,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  ZoomIn,
  LinearTransition,
} from "react-native-reanimated";
import { Check, Heart, Layers, NotebookPen, MapPin } from "lucide-react-native";
import { useT } from "./ui";
import type { Memory } from "./store";
import {
  galleryMetrics,
  galleryTitle,
  anchorOffset,
  galleryRows,
  periodAt,
  type Line,
} from "./libraryModel";
import { readable } from "./calendar";
import { TrailMascot } from "./TrailMascot";
import { Glass, row, Thumb, tick } from "./LibraryVisuals";

const badge = {
  ...row,
  position: "absolute",
  padding: 4,
  backgroundColor: "#06163799",
  borderRadius: 9,
  gap: 3,
} as const;
function span(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  return b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}
export function Gallery({
  items,
  media,
  cols,
  density,
  offset,
  scroll,
  open,
  select,
  selected,
  locations,
  likes,
  empty,
}: {
  items: Memory[];
  media: boolean;
  cols: number;
  density: (n: number) => void;
  offset: number;
  scroll: (y: number) => void;
  open: (id: string) => void;
  select: (id: string) => void;
  selected: Set<string>;
  locations: Map<string, string>;
  likes: Set<string>;
  empty: React.ReactNode;
}) {
  const t = useT(),
    [width, w] = useState(0),
    [height, h] = useState(0);
  const { fontScale } = useWindowDimensions();
  const {
    compact,
    list: asList,
    inset,
    gap,
    cell,
    cover: size,
    content,
    length,
  } = galleryMetrics(width, cols, fontScale);
  const radius = 5;
  const {
    rows,
    sticky,
    height: total,
  } = useMemo(
    () => galleryRows(items, media, cols, size, length),
    [items, media, cols, size, length],
  );
  const list = useRef<FlatList<Line>>(null),
    pinch = useRef(0),
    blocked = useRef(0),
    seen = useRef(new Set<string>());
  const [visible, show] = useState(false),
    [preview, peek] = useState<number>(),
    pos = useSharedValue(0);
  const [surprise, react] = useState(false);
  const reaction = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [initial] = useState(offset);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    last = useRef(-1);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(reaction.current);
    },
    [],
  );
  const range = Math.max(0, total + 150 - height),
    rail = Math.max(1, height - 184);
  const thumbStyle = useAnimatedStyle(() => ({
    top: pos.get() * Math.max(0, rail - 36),
  }));
  const previewStyle = useAnimatedStyle(() => ({
    top: pos.get() * Math.max(0, rail - 62),
  }));

  const position = useRef(offset),
    previous = useRef({ rows, cols, width });
  React.useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { rows, cols, width };
    if (!old.width || !width || (old.cols === cols && old.width === width))
      return;
    const y = Math.min(range, anchorOffset(old.rows, rows, position.current));
    list.current?.scrollToOffset({ offset: y, animated: false });
    position.current = y;
  }, [cols, width, range, rows]);
  function flash() {
    show(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(false), 1450);
  }
  function drag(e: GestureResponderEvent) {
    clearTimeout(timer.current);
    const p = Math.min(1, Math.max(0, e.nativeEvent.locationY / rail));
    const index = periodAt(rows, sticky, p * total);
    if (index === undefined) return;
    if (last.current !== index) {
      tick();
      if (
        last.current >= 0 &&
        rows[last.current]?.date.slice(0, 4) !== rows[index].date.slice(0, 4)
      ) {
        react(true);
        clearTimeout(reaction.current);
        reaction.current = setTimeout(() => react(false), 450);
      }
      last.current = index;
      peek(index);
      list.current?.scrollToOffset({
        offset: Math.min(range, rows[index].offset),
        animated: false,
      });
    }
    pos.set(p);
  }
  function end() {
    peek(undefined);
    last.current = -1;
    flash();
  }
  const current = preview === undefined ? undefined : rows[preview],
    sample =
      preview === undefined ? undefined : rows[preview + 1]?.cells[0]?.photo;
  return (
    <View
      style={{ flex: 1 }}
      onLayout={(e) => {
        w(e.nativeEvent.layout.width);
        h(e.nativeEvent.layout.height);
      }}
      onMoveShouldSetResponderCapture={(e) => {
        if (!asList && span(e) && !pinch.current) {
          pinch.current = span(e);
          return true;
        }
        return false;
      }}
      onResponderMove={(e) => {
        const dist = span(e);
        if (pinch.current && dist && Math.abs(dist - pinch.current) > 32) {
          density(
            Math.max(2, Math.min(4, cols + (dist > pinch.current ? -1 : 1))),
          );
          pinch.current = 0;
          blocked.current = Date.now() + 350;
          tick();
        }
      }}
      onResponderRelease={() => (pinch.current = 0)}
      onResponderTerminate={() => (pinch.current = 0)}
    >
      {width > 0 && (
        <FlatList
          ref={list}
          data={rows}
          extraData={selected}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={<>{empty}</>}
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={sticky}
          contentContainerStyle={{ paddingBottom: 150 }}
          windowSize={7}
          getItemLayout={(_, index) => ({
            index,
            length: rows[index]?.length || 0,
            offset: rows[index]?.offset || 0,
          })}
          contentOffset={{ x: 0, y: Math.min(initial, range) }}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const y = Math.max(0, e.nativeEvent.contentOffset.y);
            position.current = y;
            scroll(y);
            if (last.current < 0 && range) {
              pos.set(Math.min(1, y / range));
              flash();
            }
          }}
          renderItem={({ item: r }) =>
            !r.cells.length ? (
              <View
                style={{
                  height: 44,
                  backgroundColor: t.bg,
                  justifyContent: "center",
                  paddingHorizontal: 16,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: "600", color: t.ink }}>
                  {readable(r.date) || "Undated"}
                </Text>
              </View>
            ) : (
              <View
                style={{
                  flexDirection: "row",
                  height: r.length,
                  gap,
                  paddingHorizontal: inset,
                }}
              >
                {r.cells.map(({ id, m, photo }) => {
                  const location = locations.get(m.place || "") || "",
                    heading = galleryTitle(m, location),
                    date = readable(m.date) || "Undated";
                  const checked = selected.has(m.id),
                    fresh = !seen.current.has(id);
                  return (
                    <Animated.View
                      key={id}
                      layout={LinearTransition.duration(220)}
                      entering={fresh ? FadeIn.duration(190) : undefined}
                      onLayout={() => seen.current.add(id)}
                      style={{ width: cell, height: content }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: checked }}
                        accessibilityLabel={[heading, date, location]
                          .filter(Boolean)
                          .join(", ")}
                        accessibilityHint="Hold to select"
                        onLongPress={() => {
                          if (!pinch.current && Date.now() > blocked.current) {
                            tick();
                            select(m.id);
                          }
                        }}
                        onPress={() => {
                          if (Date.now() > blocked.current)
                            (selected.size ? select : open)(m.id);
                        }}
                        style={({ pressed }) => ({
                          flex: 1,
                          flexDirection: asList ? "row" : "column",
                          gap: asList ? 13 : 8,
                          alignItems: asList ? "center" : "stretch",
                          opacity: pressed ? 0.8 : 1,
                        })}
                      >
                        <Animated.View
                          layout={LinearTransition.duration(200)}
                          style={{
                            width: size,
                            height: size,
                            borderRadius: radius,
                            overflow: "hidden",
                            backgroundColor: photo
                              ? t.wash
                              : t.dark
                                ? "#202c42"
                                : "#e2edff",
                          }}
                        >
                          {photo ? (
                            <Thumb id={photo} />
                          ) : (
                            <View
                              style={{
                                flex: 1,
                                padding: compact ? 6 : 12,
                                justifyContent: "center",
                                gap: 6,
                              }}
                            >
                              <NotebookPen size={18} color={t.link} />
                              {!asList && (
                                <Text
                                  maxFontSizeMultiplier={1.4}
                                  numberOfLines={compact ? 2 : 4}
                                  style={{
                                    fontSize: compact ? 12 : 14,
                                    lineHeight: compact ? 15 : 19,
                                    color: t.ink,
                                  }}
                                >
                                  {m.notes.trim() || heading}
                                </Text>
                              )}
                            </View>
                          )}
                          {likes.has(m.id) && (
                            <View style={{ ...badge, left: 5, bottom: 5 }}>
                              <Heart size={12} fill="white" color="white" />
                            </View>
                          )}
                          {!media && m.photos.length > 1 && (
                            <View style={{ ...badge, right: 5, bottom: 5 }}>
                              <Layers size={12} color="white" />
                              <Text style={{ color: "white", fontSize: 11 }}>
                                {m.photos.length}
                              </Text>
                            </View>
                          )}
                          {checked && (
                            <View
                              style={[
                                StyleSheet.absoluteFill,
                                {
                                  backgroundColor: "#2162ce45",
                                  borderWidth: 2,
                                  borderRadius: radius,
                                  borderColor: "#2162CE",
                                },
                              ]}
                            >
                              <Animated.View
                                entering={ZoomIn.springify()}
                                style={{
                                  ...badge,
                                  top: 4,
                                  right: 4,
                                  backgroundColor: "#2162CE",
                                  borderRadius: 14,
                                }}
                              >
                                <Check size={16} color="white" />
                              </Animated.View>
                            </View>
                          )}
                        </Animated.View>
                        {!compact && (
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              maxFontSizeMultiplier={1.4}
                              numberOfLines={2}
                              style={{
                                fontSize: 16,
                                lineHeight: 20,
                                fontWeight: "600",
                                letterSpacing: -0.25,
                                color: t.ink,
                              }}
                            >
                              {heading}
                            </Text>
                            {asList && !!m.notes.trim() && (
                              <Text
                                maxFontSizeMultiplier={1.4}
                                numberOfLines={2}
                                style={{
                                  fontSize: 13,
                                  lineHeight: 17,
                                  color: t.sub,
                                }}
                              >
                                {m.notes.trim()}
                              </Text>
                            )}
                            <Text
                              maxFontSizeMultiplier={1.4}
                              numberOfLines={1}
                              style={{
                                fontSize: 12,
                                lineHeight: 16,
                                color: t.sub,
                              }}
                            >
                              {date}
                            </Text>
                            {!!location && (
                              <View style={{ ...row, gap: 3 }}>
                                <MapPin size={12} color={t.link} />
                                <Text
                                  maxFontSizeMultiplier={1.4}
                                  numberOfLines={1}
                                  style={{
                                    flex: 1,
                                    fontSize: 12,
                                    lineHeight: 16,
                                    color: t.sub,
                                  }}
                                >
                                  {location}
                                </Text>
                              </View>
                            )}
                          </View>
                        )}
                      </Pressable>
                    </Animated.View>
                  );
                })}
              </View>
            )
          }
        />
      )}
      {range > 0 && visible && sticky.length > 1 && (
        <Animated.View
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(320)}
          style={{
            position: "absolute",
            right: 0,
            top: 16,
            width: current ? 52 : 24,
            height: rail,
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={drag}
          onResponderMove={drag}
          onResponderRelease={end}
          onResponderTerminate={end}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              thumbStyle,
              {
                position: "absolute",
                right: 3,
                height: 36,
                width: current ? 10 : 6,
                borderRadius: 8,
                backgroundColor: t.accent,
                borderWidth: 1,
                borderColor: "#ffffffaa",
              },
            ]}
          />
          {current && (
            <Animated.View
              pointerEvents="none"
              style={[
                previewStyle,
                {
                  position: "absolute",
                  right: 54,
                  width: Math.min(width - 66, 236),
                },
              ]}
            >
              <Glass>
                <View style={{ ...row, padding: 6 }}>
                  <TrailMascot
                    size={46}
                    expression={surprise ? "happy" : "curious"}
                    gazeTarget={{ x: 1, y: 0 }}
                  />
                  <Text style={{ flex: 1, color: t.ink, fontWeight: "600" }}>
                    {readable(current.date) || "Undated"}
                  </Text>
                  {sample && (
                    <View style={{ width: 42, height: 42 }}>
                      <Thumb id={sample} />
                    </View>
                  )}
                </View>
              </Glass>
            </Animated.View>
          )}
        </Animated.View>
      )}
    </View>
  );
}
