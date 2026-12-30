import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Pressable,
  Text,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Bookmark,
  Ellipsis,
  MapPin,
  Star,
  CalendarDays,
  Users,
  Share2,
  Heart,
  Play,
  Tag,
  Smile,
  Folder,
  Ticket,
  LockKeyhole,
  ChevronRight,
  type LucideIcon,
} from "lucide-react-native";
import Animated, {
  useReducedMotion,
  useAnimatedScrollHandler,
  useSharedValue,
  useAnimatedStyle,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import { T, useT, photo, B, Row } from "./ui";
import { Action, Sheet, toast } from "./kit";
import { Atlas, Credit } from "./maps";
import { Keepsake } from "./portable";
import { formatDate } from "./dateSelection";
import type { Point, Memory, repository } from "./store";
import { canRelive, detailContent } from "./memoryDetail";
import { CircleButton, Gallery, Mosaic, DetailViewer } from "./MemoryMedia";
import { TrailMascot } from "./TrailMascot";
import { keepsakeFile, Viewer } from "./JournalMedia";
import type { Keepsake as PrivateItem } from "./journalModel";

const row = { flexDirection: "row", alignItems: "center", gap: 8 } as const;
function Fact({
  icon: Icon,
  value,
  label,
}: {
  icon: LucideIcon;
  value?: string;
  label: string;
}) {
  const t = useT();
  if (!value?.trim()) return null;
  return (
    <View
      accessible
      accessibilityLabel={label + ", " + value}
      style={{ ...row, maxWidth: "100%", gap: 6 }}
    >
      <Icon color={t.link} size={16} strokeWidth={1.8} />
      <Text
        style={{ fontSize: 14, lineHeight: 21, color: t.sub, flexShrink: 1 }}
      >
        {value}
      </Text>
    </View>
  );
}
function Heading({ label }: { label: string }) {
  const t = useT();
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontSize: 19,
        fontWeight: "700",
        color: t.ink,
        letterSpacing: -0.35,
      }}
    >
      {label}
    </Text>
  );
}

function PrivatePapers({ items }: { items: PrivateItem[] }) {
  const t = useT(),
    [uri, show] = useState("");
  return (
    <View style={{ gap: 12 }}>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Heading label="Keepsakes" />
        <Fact icon={LockKeyhole} label="Visibility" value="Private" />
      </View>
      {items.map((item, i) => {
        const caption = item.caption.trim() || "Keepsake " + (i + 1);
        return (
          <Pressable
            key={item.id}
            accessibilityLabel={"Open private keepsake " + (i + 1)}
            accessibilityRole="button"
            onPress={() => {
              const file = keepsakeFile(item.id);
              if (file.exists) show(file.uri);
              else
                toast("This keepsake isn’t available on this device.", "error");
            }}
            style={({ pressed }) => ({
              ...row,
              gap: 14,
              backgroundColor: t.dark ? "#262626" : "#FFFCF5",
              borderRadius: 13,
              padding: 16,
              boxShadow: "0 2px 8px #14223C14",
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Ticket size={26} color={t.link} />
            <View style={{ width: 1, height: 36, backgroundColor: t.line }} />
            <Text
              numberOfLines={3}
              style={{ color: t.ink, fontSize: 16, flex: 1, fontWeight: "500" }}
            >
              {caption}
            </Text>
            <ChevronRight color={t.sub} size={18} />
          </Pressable>
        );
      })}
      {!!uri && <Viewer uri={uri} close={() => show("")} />}
    </View>
  );
}

type Props = {
  m: Memory;
  p?: Point;
  history: Memory[];
  open: (id: string) => void;
  more: () => void;
  bookmark: (p: Point) => void;
  visit: () => void;
  repo: ReturnType<typeof repository>;
  collections: { name: string; id: string }[];
  onFavorite: () => void;
  onMap: (p: Point) => void;
};
export function MemoryScreen({
  m,
  p,
  history,
  open,
  more,
  bookmark,
  visit,
  repo,
  collections,
  onFavorite,
  onMap,
}: Props) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    { width, height } = useWindowDimensions(),
    reduce = useReducedMotion();
  const { date, title, facts, excluded } = detailContent(m, p);
  const albums = collections
    .filter((c) => m.albums.includes(c.id))
    .map((c) => c.name);
  const [failed, skip] = useState<string[]>([]);
  const existing = useMemo(
    () => m.photos.filter((k) => photo(k).exists),
    [m.photos],
  );
  const photos = useMemo(
    () => existing.filter((k) => !failed.includes(k)),
    [existing, failed],
  );
  const [items] = useState<PrivateItem[]>(() =>
    JSON.parse(repo.get("keepsakes." + m.id) || "[]"),
  );
  const [liked, like] = useState<boolean>(() =>
    JSON.parse(repo.get("library.likes") || "[]").includes(m.id),
  );
  const [archived] = useState<boolean>(() =>
    JSON.parse(repo.get("library.archive") || "[]").includes(m.id),
  );
  const [page, select] = useState(0),
    [viewer, show] = useState<"full" | "relive">(),
    [share, preview] = useState(false),
    [reaction, react] = useState(false),
    [all, expand] = useState(false);
  const index = Math.min(page, Math.max(0, photos.length - 1)),
    hasMedia = photos.length > 0;
  const relive = canRelive(photos, excluded, archived);
  const media = {
    photos,
    index,
    select,
    missing: (id: string) =>
      skip((prev) => (prev.includes(id) ? prev : [...prev, id])),
  };
  const backgroundColor = t.paper.slice(0, 7);
  const hero = Math.max(220, Math.min(height * 0.54, width * 1.24, 640));
  const bar = 62;
  const scroll = useSharedValue(0);
  const handler = useAnimatedScrollHandler((event) => {
    scroll.value = event.contentOffset.y;
  });
  const header = useAnimatedStyle(() => ({
    opacity: !hasMedia
      ? 1
      : Math.max(0, Math.min(1, (scroll.value - hero + bar + 30) / 30)),
  }));
  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => react(false), 1300);
    return () => clearTimeout(timer);
  }, [reaction]);
  function favorite() {
    try {
      const ids = new Set<string>(
        JSON.parse(repo.get("library.likes") || "[]"),
      );
      const next = !ids.has(m.id);
      if (next) ids.add(m.id);
      else ids.delete(m.id);
      repo.set("library.likes", JSON.stringify([...ids]));
      like(next);
      react(next && m.notes.length < 420);
      onFavorite();
      H.selectionAsync().catch(() => {});
    } catch {
      toast("Could not update favorites. Please try again.", "error");
    }
  }
  const showFull = () => show("full");
  const address = p?.address || p?.city;
  const when = [date === title ? "" : date, m.details.Time]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={{ flex: 1, backgroundColor, paddingTop: safe.top }}>
      <Animated.ScrollView
        onScroll={handler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: safe.bottom + 38 }}
      >
        {hasMedia ? (
          <View style={{ height: hero, backgroundColor: t.wash }}>
            <Gallery {...media} open={showFull} />
          </View>
        ) : (
          <View style={{ height: bar }} />
        )}
        <View
          style={{
            width: "100%",
            maxWidth: 720,
            alignSelf: "center",
            paddingTop: hasMedia ? 21 : 12,
            paddingHorizontal: Math.max(
              width < 360 ? 17 : 22,
              safe.left + 12,
              safe.right + 12,
            ),
            gap: 24,
          }}
        >
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              selectable
              style={{
                color: t.ink,
                fontSize: width < 360 ? 27 : 31,
                fontWeight: "700",
                letterSpacing: -0.85,
              }}
            >
              {title}
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 16,
                rowGap: 7,
              }}
            >
              <Fact icon={CalendarDays} value={when} label="Date" />
              <Fact
                icon={MapPin}
                value={p?.name === title ? undefined : p?.name}
                label="Place"
              />
              <Fact
                icon={Tag}
                value={
                  m.category === title || m.category === "Place"
                    ? undefined
                    : m.category
                }
                label="Category"
              />
              <Fact icon={Smile} value={m.details.Mood} label="Mood" />
              <Fact
                icon={Star}
                value={m.rating ? m.rating + " / 5" : undefined}
                label="Rating"
              />
              <Fact icon={Users} value={m.companions} label="People" />
            </View>
            {photos.length < m.photos.length && (
              <T muted size={13}>
                Some photos aren’t available on this device.
              </T>
            )}
            {relive && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Relive this memory"
                onPress={() => show("relive")}
                style={({ pressed }) => ({
                  ...row,
                  paddingHorizontal: 22,
                  backgroundColor: "#2162CE",
                  borderRadius: 24,
                  minHeight: 46,
                  alignSelf: "flex-start",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Play fill="white" size={16} color="white" />
                <Text
                  style={{ fontWeight: "700", color: "white", fontSize: 16 }}
                >
                  Relive
                </Text>
              </Pressable>
            )}
          </View>
          {!!m.notes.trim() && (
            <Text
              selectable
              style={{ fontSize: 17, lineHeight: 28, color: t.ink }}
            >
              {m.notes}
            </Text>
          )}
          {photos.length > 1 && <Mosaic {...media} open={showFull} />}
          {!!items.length && <PrivatePapers items={items} />}
          {p && (
            <View style={{ gap: 10 }}>
              <View style={row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Heading label={p.name} />
                  {!!address && address !== p.name && (
                    <T size={14} muted>
                      {address}
                    </T>
                  )}
                </View>
                <CircleButton
                  icon={Bookmark}
                  label={p.saved ? "Remove place bookmark" : "Bookmark place"}
                  filled={!!p.saved}
                  on={() => {
                    bookmark(p);
                    toast(p.saved ? "Bookmark removed" : "Place saved");
                  }}
                />
              </View>
              {p.lat != null && p.lon != null && (
                <>
                  <View pointerEvents="none">
                    <Atlas preview points={[p]} memories={[m]} />
                  </View>
                  <Row>
                    <B on={() => onMap(p)}>View on map</B>
                    <B on={visit}>Add another visit</B>
                  </Row>
                </>
              )}
              {p.lat == null && <B on={visit}>Add another visit</B>}
              {p.source === "geoapify" && <Credit />}
            </View>
          )}
          {(facts.length > 0 || albums.length > 0) && (
            <View style={{ gap: 12 }}>
              <Heading label="Details" />
              <Fact
                icon={Folder}
                value={albums.join(" · ")}
                label="Collections"
              />
              {facts.map(([k, v]) => (
                <View key={k} style={{ gap: 4 }}>
                  <T muted size={13}>
                    {k}
                  </T>
                  <Text
                    selectable
                    style={{ color: t.ink, fontSize: 16, lineHeight: 24 }}
                  >
                    {v}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {!!history.length && (
            <View style={{ gap: 4 }}>
              <Heading label="More from this place" />
              {history.slice(0, all ? undefined : 3).map((v) => (
                <Action
                  key={v.id}
                  icon={CalendarDays}
                  label={v.title || v.category}
                  detail={formatDate(v.date, true)}
                  on={() => open(v.id)}
                />
              ))}
              {history.length > 3 && (
                <B on={() => expand(!all)}>
                  {all ? "Show less" : "Show all " + history.length}
                </B>
              )}
            </View>
          )}
          <View
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: t.line,
              paddingTop: 8,
            }}
          >
            <Action
              icon={Share2}
              label="Share memory card"
              on={() => preview(true)}
            />
          </View>
        </View>
      </Animated.ScrollView>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: safe.top + 8,
          paddingBottom: 10,
          paddingLeft: safe.left + 16,
          paddingRight: safe.right + 16,
          ...row,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor }, header]}
        />
        <CircleButton icon={ArrowLeft} label="Back" on={() => open("")} />
        <View style={{ flex: 1 }} />
        {reaction && !viewer && (
          <Animated.View
            entering={reduce ? undefined : FadeIn}
            exiting={reduce ? undefined : FadeOut}
          >
            <TrailMascot interactive={false} size={38} expression="happy" />
          </Animated.View>
        )}
        <CircleButton
          icon={Heart}
          filled={liked}
          label={liked ? "Remove from favorites" : "Favorite memory"}
          on={favorite}
        />
        <CircleButton icon={Ellipsis} label="Memory actions" on={more} />
      </View>
      {share && (
        <Sheet
          title="Share memory card"
          close={() => preview(false)}
          flushBottom
        >
          <Keepsake m={m} place={p} />
        </Sheet>
      )}
      {viewer && hasMedia && (
        <DetailViewer
          {...media}
          title={title}
          date={date}
          relive={viewer === "relive" && relive}
          close={() => show(undefined)}
        />
      )}
    </View>
  );
}
