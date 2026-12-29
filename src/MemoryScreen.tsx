import React, { useState } from "react";
import {
  View,
  ScrollView,
  FlatList,
  Pressable,
  Text,
  StyleSheet,
  useWindowDimensions,
  Modal,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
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
  X,
  ChevronRight,
  ChevronLeft,
  type LucideIcon,
} from "lucide-react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Hero, T, useT, photo, B } from "./ui";
import { Action, Sheet, toast } from "./kit";
import { Atlas, Credit } from "./maps";
import { Keepsake } from "./portable";
import { readable } from "./calendar";
import type { Point, Memory } from "./store";

function Gallery({
  photos,
  index,
  select,
  open,
}: {
  photos: string[];
  index: number;
  select: (i: number) => void;
  open?: () => void;
}) {
  const [width, measure] = useState(0);
  const list = React.useRef<FlatList<string>>(null);
  const reduce = useReducedMotion();
  const current = React.useRef(index);
  React.useEffect(() => {
    if (width && current.current !== index) {
      current.current = index;
      list.current?.scrollToOffset({
        offset: index * width,
        animated: !reduce,
      });
    }
  }, [index, width, reduce]);
  return (
    <View
      style={{ flex: 1 }}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <FlatList
          key={width}
          ref={list}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          data={photos}
          keyExtractor={(id) => id}
          initialScrollIndex={index}
          initialNumToRender={2}
          windowSize={3}
          getItemLayout={(_, i) => ({
            index: i,
            length: width,
            offset: i * width,
          })}
          onMomentumScrollEnd={(e) => {
            const i = Math.max(
              0,
              Math.min(
                photos.length - 1,
                Math.round(e.nativeEvent.contentOffset.x / width),
              ),
            );
            current.current = i;
            select(i);
          }}
          renderItem={({ item, index: i }) => (
            <Pressable
              style={{ width, height: "100%" }}
              accessibilityRole={open ? "imagebutton" : "image"}
              accessibilityLabel={"Photo " + (i + 1) + " of " + photos.length}
              onPress={
                open
                  ? () => {
                      select(i);
                      open();
                    }
                  : undefined
              }
            >
              <Image
                source={photo(item).uri}
                recyclingKey={item}
                style={StyleSheet.absoluteFill}
                contentFit={open ? "cover" : "contain"}
              />
            </Pressable>
          )}
        />
      )}
      {open && photos.length > 1 && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 14,
            right: 14,
            backgroundColor: "#0009",
            borderRadius: 18,
            paddingHorizontal: 10,
            paddingVertical: 5,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              color: "white",
              fontVariant: ["tabular-nums"],
            }}
          >
            {index + 1} / {photos.length}
          </Text>
        </View>
      )}
    </View>
  );
}
function Overlay({
  icon: Icon,
  label,
  on,
  filled = false,
}: {
  icon: LucideIcon;
  label: string;
  on: () => void;
  filled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={on}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: pressed ? "#1119" : "#12192260",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "#FFFFFF70",
      })}
    >
      {Platform.OS === "ios" && (
        <BlurView style={StyleSheet.absoluteFill} intensity={40} tint="dark" />
      )}
      <Icon color="white" fill={filled ? "white" : "none"} size={17} />
    </Pressable>
  );
}
type Props = {
  m: Memory;
  p?: Point;
  title: string;
  history: Memory[];
  open: (id: string) => void;
  edit: () => void;
  more: () => void;
  bookmark: (p: Point) => void;
  visit: () => void;
};
export function MemoryScreen({
  m,
  p,
  title,
  history,
  open,
  edit,
  more,
  bookmark,
  visit,
}: Props) {
  const t = useT(),
    safe = useSafeAreaInsets(),
    { width, height } = useWindowDimensions();
  const photos = React.useMemo(
    () => m.photos.filter((id) => photo(id).exists),
    [m.photos],
  );
  const [page, select] = useState(0),
    [full, zoom] = useState(false),
    [expanded, expand] = useState(false),
    [showPeople, togglePeople] = useState(false),
    [share, preview] = useState(false);
  const index = Math.min(page, Math.max(0, photos.length - 1));
  const strip = React.useRef<React.ElementRef<typeof ScrollView>>(null);
  const [stripWidth, measureStrip] = useState(0);
  const reduce = useReducedMotion();
  React.useEffect(() => {
    if (!stripWidth) return;
    const center = index * 60 + 26;
    const limit = photos.length * 60 - 8 - stripWidth;
    strip.current?.scrollTo({
      x: Math.max(0, Math.min(limit, center - stripWidth / 2)),
      animated: !reduce,
    });
  }, [index, stripWidth, photos.length, reduce]);
  const selected = photos[index],
    accent = t.link;
  const location = p
    ? [p.name === title ? "" : p.name, p.city || p.address]
        .filter(Boolean)
        .join(" · ")
    : "";
  const people = m.companions
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const date = [m.date, m.end].filter(Boolean).map(readable).join(" – ");
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: safe.top }}>
      <ScrollView
        contentContainerStyle={{
          width: "100%",
          maxWidth: 680,
          alignSelf: "center",
          paddingHorizontal: 10,
          paddingTop: 8,
          paddingBottom: 30,
        }}
      >
        <View
          style={{
            height: Math.min(510, width * 1.14, height * 0.5),
            borderRadius: 18,
            overflow: "hidden",
            backgroundColor: t.wash,
          }}
        >
          {selected ? (
            <Gallery
              photos={photos}
              index={index}
              select={select}
              open={() => zoom(true)}
            />
          ) : (
            <View style={StyleSheet.absoluteFill}>
              <Hero m={m} caption="" large artwork />
            </View>
          )}
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              top: 16,
              left: 16,
              right: 16,
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            <Overlay icon={ArrowLeft} label="Back" on={() => open("")} />
            <View style={{ flexDirection: "row", gap: 12 }}>
              {p && (
                <Overlay
                  icon={Bookmark}
                  label={p.saved ? "Remove place bookmark" : "Bookmark place"}
                  filled={!!p.saved}
                  on={() => {
                    bookmark(p);
                    toast(p.saved ? "Bookmark removed" : "Place saved");
                  }}
                />
              )}
              <Overlay icon={Ellipsis} label="Memory actions" on={more} />
            </View>
          </View>
        </View>
        <View
          style={{
            paddingHorizontal: width < 360 ? 10 : 17,
            paddingTop: 19,
            gap: 15,
          }}
        >
          {photos.length > 1 && (
            <ScrollView
              ref={strip}
              onLayout={(e) => measureStrip(e.nativeEvent.layout.width)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {photos.map((id, i) => (
                <Pressable
                  key={id}
                  onPress={() => select(i)}
                  accessibilityRole="button"
                  accessibilityLabel={"Show photo " + (i + 1)}
                  accessibilityState={{ selected: index === i }}
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 11,
                    borderWidth: 2,
                    borderColor: index === i ? accent : "transparent",
                    padding: 2,
                  }}
                >
                  <Image
                    style={{
                      flex: 1,
                      borderRadius: 7,
                      opacity: index === i ? 1 : 0.74,
                    }}
                    source={photo(id).uri}
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <T size={22}>{title}</T>
            </View>
            {!!m.rating && (
              <View style={row}>
                <Star color="#EAB419" fill="#EAB419" size={18} />
                <T>{m.rating}</T>
              </View>
            )}
          </View>
          <View style={row}>
            <View style={{ flex: 1, gap: 5 }}>
              {!!location && (
                <View style={row}>
                  <MapPin size={16} color={accent} />
                  <Text style={{ color: t.sub, flex: 1, fontSize: 14 }}>
                    {location}
                  </Text>
                </View>
              )}
              <View style={row}>
                <CalendarDays color={accent} size={16} />
                <View style={{ flex: 1 }}>
                  <T muted size={14}>
                    {[date, m.category === title ? "" : m.category]
                      .filter(Boolean)
                      .join(" · ") || "Date unknown"}
                  </T>
                </View>
              </View>
            </View>
            {!!people.length && (
              <Pressable
                accessibilityLabel={"With " + m.companions}
                accessibilityRole="button"
                accessibilityState={{ expanded: showPeople }}
                onPress={() => togglePeople(!showPeople)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  minHeight: 44,
                  paddingLeft: 8,
                }}
              >
                {people.slice(0, 4).map((name, i) => (
                  <View
                    key={i}
                    style={{
                      width: 33,
                      height: 33,
                      borderRadius: 17,
                      marginLeft: -7,
                      borderWidth: 2,
                      borderColor: t.bg,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: t.accent,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        color: "white",
                        fontWeight: "600",
                      }}
                    >
                      {i === 3 && people.length > 4
                        ? "+" + (people.length - 3)
                        : name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                ))}
              </Pressable>
            )}
          </View>
          {showPeople && !!people.length && (
            <View style={row}>
              <Users size={17} color={accent} />
              <View style={{ flex: 1 }}>
                <T muted>{m.companions}</T>
              </View>
            </View>
          )}
          {!!m.notes && (
            <View style={{ gap: 4 }}>
              <Text style={{ color: t.sub, fontSize: 15, lineHeight: 23 }}>
                {expanded || m.notes.length <= 140
                  ? m.notes
                  : m.notes.slice(0, 140).trimEnd() + "…"}
              </Text>
              {m.notes.length > 140 && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={9}
                  onPress={() => expand(!expanded)}
                >
                  <Text
                    style={{ color: accent, fontWeight: "600", fontSize: 15 }}
                  >
                    {expanded ? "Show less" : "Read more"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
          {photos.length < m.photos.length && (
            <T muted>Some photos are unavailable on this device.</T>
          )}
          {Object.entries(m.details)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View key={k} style={{ gap: 4 }}>
                <T muted size={13}>
                  {k}
                </T>
                <T>{v}</T>
              </View>
            ))}
          {p && p.lon !== null && <Atlas memories={[m]} points={[p]} />}
          {p && (
            <View>
              {p.source === "geoapify" && <Credit />}
              {history.length > 0 && <T size={19}>Other visits</T>}
              {history.map((v) => (
                <Action
                  key={v.id}
                  icon={CalendarDays}
                  label={v.title || v.category}
                  detail={readable(v.date) || "Undated"}
                  on={() => open(v.id)}
                />
              ))}
              <Action
                icon={MapPin}
                on={visit}
                label={"Add another visit to " + p.name}
              />
            </View>
          )}
        </View>
      </ScrollView>
      <View
        style={{
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: Math.max(12, safe.bottom),
          backgroundColor: t.paper,
          flexDirection: "row",
          alignItems: "center",
          gap: 18,
        }}
      >
        <B on={edit}>Edit</B>
        <Pressable
          accessibilityRole="button"
          hitSlop={2}
          onPress={() => preview(true)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 44,
            backgroundColor: t.accent,
            borderRadius: 28,
            opacity: pressed ? 0.8 : 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          })}
        >
          <Share2 size={17} color="white" />
          <T white size={15}>
            Share keepsake
          </T>
        </Pressable>
      </View>
      {share && (
        <Sheet title="Share keepsake" close={() => preview(false)}>
          <Keepsake m={m} place={p} />
        </Sheet>
      )}
      {full && selected && (
        <Modal visible onRequestClose={() => zoom(false)}>
          <View
            style={{
              flex: 1,
              backgroundColor: "black",
              paddingTop: safe.top + 12,
              paddingBottom: safe.bottom + 12,
            }}
          >
            <View style={{ alignSelf: "flex-end", marginRight: 16 }}>
              <Overlay icon={X} on={() => zoom(false)} label="Close photo" />
            </View>
            <Gallery photos={photos} index={index} select={select} />
            <View style={[row, { justifyContent: "space-evenly" }]}>
              <Overlay
                icon={ChevronLeft}
                label="Previous photo"
                on={() => select((index + photos.length - 1) % photos.length)}
              />
              <T white>
                {index + 1} / {photos.length}
              </T>
              <Overlay
                icon={ChevronRight}
                label="Next photo"
                on={() => select((index + 1) % photos.length)}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}
const row = { flexDirection: "row", alignItems: "center", gap: 8 } as const;
