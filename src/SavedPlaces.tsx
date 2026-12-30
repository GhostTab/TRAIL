import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  Linking,
  Platform,
  StyleSheet,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import {
  ArrowLeft,
  Bookmark,
  Heart,
  House,
  Check,
  MapPin,
  Navigation,
  ArrowDownWideNarrow,
  X,
  ChevronRight,
  Utensils,
  Coffee,
  Music,
  Trees,
  GraduationCap,
  ShoppingBag,
  Landmark,
  MapPinned,
  ChevronUp,
  ChevronDown,
} from "lucide-react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as H from "expo-haptics";
import { T, B, Row, useT } from "./ui";
import { IconButton, SearchBar, toast } from "./kit";
import { DatePicker } from "./DatePicker";
import { TrailMascot } from "./TrailMascot";
import {
  directory,
  placeFilters,
  browse,
  changeMark,
  type Marks,
  type PlaceRow,
} from "./placeStatus";
import type { Point, repository } from "./store";

const messages = [
  "Found somewhere worth remembering?",
  "Save a place for another day.",
  "Some places just feel special.",
  "Where have you been lately?",
  "Every home has a story.",
];
const icons = {
  All: MapPinned,
  Bookmark,
  Favorite: Heart,
  Visited: Check,
  Lived: House,
};
const labels = ["All", "Bookmarks", "Favorites", "Visited", "Lived"];
function symbol({ p, flags }: PlaceRow) {
  const name = [p.category, p.name].join(" ").toLowerCase();
  if (/café|cafe|coffee/.test(name)) return Coffee;
  if (/restaurant|food|catering|dining/.test(name)) return Utensils;
  if (/concert|music|arena|theat/.test(name)) return Music;
  if (/\bpark\b|garden|nature/.test(name)) return Trees;
  if (/school|university|college|education/.test(name)) return GraduationCap;
  if (/mall|shopping|commercial/.test(name)) return ShoppingBag;
  if (/landmark|museum|historic|tourism/.test(name)) return Landmark;
  return flags.includes("Lived") ? House : MapPin;
}
type Props = {
  repo: ReturnType<typeof repository>;
  marks: Marks;
  places: Point[];
  visible: boolean;
  close: () => void;
  refresh: () => void;
  add: (p: Point) => void;
  view: (p: Point) => void;
  distance: (p: Point) => number;
  locate: () => Promise<boolean>;
};
export function SavedPlaces({
  repo,
  marks,
  places,
  visible,
  close,
  refresh,
  add,
  view,
  distance,
  locate,
}: Props) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    reduce = useReducedMotion(),
    { height, width, fontScale } = useWindowDimensions();
  const [q, type] = useState(""),
    [sort, order] = useState("Recently saved"),
    [menu, show] = useState(false),
    [filter, select] = useState(0),
    [id, focus] = useState(""),
    [full, expand] = useState(false),
    [locating, wait] = useState(false);
  const { rows, counts } = useMemo(
    () => directory(places, marks, JSON.parse(repo.get("map.savedAt") || "{}")),
    [places, marks, repo],
  );
  const list = useMemo(
    () => browse(rows, q, placeFilters[filter], sort, distance),
    [rows, q, filter, sort, distance],
  );
  const selected = rows.find((r) => r.p.id === id),
    p = selected?.p;
  const maximum = height - safe.top,
    partial = Math.min(maximum, Math.max(390, height * 0.67)),
    base = full ? maximum : partial;
  const progress = useSharedValue(0);
  const span = Math.max(1, maximum - partial);
  const style = useAnimatedStyle(() => ({
    height: Math.min(maximum, Math.max(96, partial + progress.value * span)),
  }));
  function snap(next: boolean) {
    const destination = next ? 1 : 0;
    expand(next);
    progress.set(
      reduce
        ? destination
        : withSpring(destination, {
            damping: 26,
            stiffness: 240,
            overshootClamping: true,
          }),
    );
  }
  function dismiss() {
    Keyboard.dismiss();
    show(false);
    focus("");
    expand(false);
    progress.set(0);
    close();
  }
  function back() {
    if (menu) show(false);
    else if (id) focus("");
    else dismiss();
  }
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5,
    onPanResponderGrant: () => Keyboard.dismiss(),
    onPanResponderMove: (_, g) => progress.set((base - partial - g.dy) / span),
    onPanResponderRelease: (_, g) => {
      const travel = g.dy + g.vy * 80;
      if (
        travel > base * 0.47 ||
        (travel > 90 && (!full || partial === maximum))
      )
        dismiss();
      else snap(Math.abs(travel) < 38 ? full : travel < 0);
    },
    onPanResponderTerminate: () => snap(full),
  });
  function change(k: (typeof placeFilters)[number]) {
    if (!p || !selected || k === "All") return;
    try {
      if (k === "Bookmark") repo.bookmark(p, !p.saved);
      else changeMark(repo, p, k);
      if (selected.flags.length === 1 && selected.flags.includes(k)) focus("");
      refresh();
      H.selectionAsync().catch(() => {});
    } catch {
      toast("Could not update this place", "error");
    }
  }
  async function sortBy(k: string) {
    show(false);
    if (k === "Nearest") {
      wait(true);
      try {
        if (!(await locate())) return;
      } finally {
        wait(false);
      }
    }
    order(k);
  }
  function render({ item: r }: { item: PlaceRow }) {
    const Icon = symbol(r),
      km = distance(r.p);
    const address = r.p.address || r.p.city;
    const details = r.flags.join(" · ");
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[r.p.name, address, details]
          .filter(Boolean)
          .join(", ")}
        onPress={() => {
          Keyboard.dismiss();
          show(false);
          focus(r.p.id);
        }}
        style={({ pressed }) => ({
          paddingVertical: 14,
          opacity: pressed ? 0.58 : 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: t.line,
        })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            backgroundColor: t.wash,
            borderRadius: 15,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={21} color={t.link} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            numberOfLines={2}
            style={{ fontSize: 16, fontWeight: "600", color: t.ink }}
          >
            {r.p.name}
          </Text>
          {!!address && (
            <Text numberOfLines={1} style={{ color: t.sub, fontSize: 14 }}>
              {address}
            </Text>
          )}
          <Text style={{ fontSize: 12, color: t.link, fontWeight: "500" }}>
            {details}
          </Text>
        </View>
        {isFinite(km) && (
          <Text style={{ fontSize: 12, color: t.sub }}>
            {km < 1 ? Math.round(km * 1000) + " m" : km.toFixed(1) + " km"}
          </Text>
        )}
        <ChevronRight color={t.sub} size={17} />
      </Pressable>
    );
  }
  const backgroundColor = t.paper.slice(0, 7);
  return (
    <Modal
      visible={visible && !locating}
      transparent
      statusBarTranslucent
      animationType={reduce ? "none" : "slide"}
      onRequestClose={back}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#00000044",
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Dismiss Saved Places"
          accessibilityRole="button"
          onPress={dismiss}
        />
        <Animated.View
          style={[
            {
              backgroundColor,
              paddingHorizontal: 16 + Math.max(safe.left, safe.right),
              paddingBottom: safe.bottom + 8,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              maxHeight: "100%",
            },
            style,
          ]}
        >
          <View {...pan.panHandlers}>
            <View
              style={{
                alignSelf: "center",
                width: 40,
                height: 4,
                borderRadius: 4,
                marginVertical: 9,
                backgroundColor: t.line,
              }}
            />
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {!!p && (
                <IconButton
                  icon={ArrowLeft}
                  label="Back to Saved Places"
                  on={() => focus("")}
                />
              )}
              <Text
                accessibilityRole="header"
                numberOfLines={2}
                style={{
                  fontSize: 22,
                  fontWeight: "700",
                  letterSpacing: -0.45,
                  color: t.ink,
                  flex: 1,
                }}
              >
                {p?.name || "Saved Places"}
              </Text>
              <IconButton
                icon={full ? ChevronDown : ChevronUp}
                label={full ? "Collapse sheet" : "Expand sheet"}
                on={() => snap(!full)}
              />
              <IconButton icon={X} label="Close Saved Places" on={dismiss} />
            </View>
          </View>
          {p && selected ? (
            <ScrollView
              key={p.id}
              contentContainerStyle={{
                gap: 16,
                paddingTop: 10,
                paddingBottom: 20,
              }}
            >
              {!!(p.address || p.city) && <T muted>{p.address || p.city}</T>}
              <Row>
                {placeFilters.slice(1).map((k) => (
                  <B
                    key={k}
                    active={selected.flags.includes(k)}
                    on={() => change(k)}
                  >
                    {k}
                  </B>
                ))}
              </Row>
              {marks[p.id]?.flags.includes("Visited") && (
                <DatePicker
                  label="Last visit"
                  value={selected.visit}
                  set={(visit) => {
                    repo.set(
                      "map.marks",
                      JSON.stringify({
                        ...marks,
                        [p.id]: { ...marks[p.id], visit },
                      }),
                    );
                    refresh();
                  }}
                />
              )}
              <Row>
                {p.lat !== null && (
                  <B
                    active
                    on={() => {
                      dismiss();
                      view(p);
                    }}
                  >
                    View on map
                  </B>
                )}
                <B
                  on={() => {
                    dismiss();
                    add(p);
                  }}
                >
                  Add memory
                </B>
                {p.lat !== null && (
                  <IconButton
                    icon={Navigation}
                    label="Directions"
                    on={() =>
                      Linking.openURL(
                        (Platform.OS === "ios"
                          ? "https://maps.apple.com/?daddr="
                          : "https://www.google.com/maps/dir/?api=1&destination=") +
                          p.lat +
                          "," +
                          p.lon,
                      ).catch(() => toast("Directions unavailable", "error"))
                    }
                  />
                )}
              </Row>
            </ScrollView>
          ) : (
            <FlatList
              key="directory"
              data={list}
              keyExtractor={(r) => r.p.id}
              renderItem={render}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              ListHeaderComponent={
                <View style={{ gap: 12, paddingVertical: 8 }}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexGrow: 1 }}
                  >
                    {placeFilters.map((k, i) => {
                      const Icon = icons[k],
                        active = i === filter,
                        color = active ? t.link : t.sub;
                      return (
                        <Pressable
                          key={k}
                          accessibilityRole="button"
                          accessibilityLabel={labels[i] + ", " + counts[i]}
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            select(i);
                            H.selectionAsync().catch(() => {});
                          }}
                          style={{
                            flex: 1,
                            minWidth: Math.max(
                              (width - 32 - safe.left - safe.right) / 5,
                              64 * fontScale,
                            ),
                            gap: 4,
                            alignItems: "center",
                            paddingVertical: 7,
                            borderBottomWidth: active ? 2 : 0,
                            borderBottomColor: t.link,
                          }}
                        >
                          <Icon size={16} color={color} />
                          <Animated.Text
                            key={counts[i]}
                            entering={
                              reduce ? undefined : FadeInDown.duration(170)
                            }
                            style={{
                              fontSize: 21,
                              fontWeight: "700",
                              color: active ? t.link : t.ink,
                            }}
                          >
                            {counts[i]}
                          </Animated.Text>
                          <Text
                            style={{ fontSize: 11, fontWeight: "600", color }}
                          >
                            {labels[i]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        backgroundColor: t.wash,
                        borderRadius: 17,
                      }}
                    >
                      <SearchBar
                        label="Search saved places"
                        value={q}
                        set={type}
                        end={
                          q ? (
                            <IconButton
                              icon={X}
                              label="Clear search"
                              on={() => type("")}
                            />
                          ) : undefined
                        }
                      />
                    </View>
                    <IconButton
                      icon={ArrowDownWideNarrow}
                      active={menu}
                      label={"Sort · " + sort}
                      on={() => {
                        Keyboard.dismiss();
                        show(!menu);
                      }}
                    />
                  </View>
                  {menu && (
                    <Animated.View
                      entering={reduce ? undefined : FadeIn.duration(130)}
                    >
                      <Row>
                        {[
                          "Recently saved",
                          "Alphabetical",
                          ...(rows.some((r) => r.visit)
                            ? ["Recently visited"]
                            : []),
                          "Nearest",
                        ].map((k) => (
                          <B key={k} active={k === sort} on={() => sortBy(k)}>
                            {k}
                          </B>
                        ))}
                      </Row>
                    </Animated.View>
                  )}
                </View>
              }
              ListEmptyComponent={
                <View
                  style={{ alignItems: "center", paddingVertical: 24, gap: 10 }}
                >
                  {!q && <TrailMascot size={52} expression="curious" />}
                  <T>{q ? "No places match your search." : messages[filter]}</T>
                </View>
              }
            />
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
