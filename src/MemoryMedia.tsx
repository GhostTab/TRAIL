import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Modal,
  PanResponder,
  type GestureResponderEvent,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Pause,
  Play,
  RotateCcw,
  type LucideIcon,
} from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
  cancelAnimation,
  FadeIn,
} from "react-native-reanimated";
import { photo, useT } from "./ui";
import { useForeground } from "./TrailMascot";
import { advance, mosaic } from "./memoryDetail";

export function CircleButton({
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
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={on}
      style={({ pressed }) => ({
        height: 44,
        width: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: t.paper.slice(0, 7),
        boxShadow: "0 2px 7px #0B163524",
        transform: [{ scale: pressed ? 0.93 : 1 }],
      })}
    >
      <Icon
        size={21}
        color={filled ? t.link : t.ink}
        fill={filled ? t.link : "none"}
      />
    </Pressable>
  );
}
type Media = {
  photos: string[];
  index: number;
  select: (i: number) => void;
  missing: (id: string) => void;
};
const track = { flexDirection: "row", alignItems: "center", gap: 12 } as const;
const white = { color: "white", fontSize: 14, fontWeight: "600" } as const;

function separation(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  return b ? Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY) : 0;
}
function ZoomPhoto({
  id,
  missing,
  width,
  lock,
  toggleControls,
}: {
  id: string;
  missing: Media["missing"];
  width: number;
  lock: (active: boolean) => void;
  toggleControls?: () => void;
}) {
  const { height } = useWindowDimensions();
  const zoom = useSharedValue(1),
    x = useSharedValue(0),
    y = useSharedValue(0);
  const transform = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: zoom.value },
    ],
  }));
  const lastTap = useRef(0);
  const gesture = useSharedValue({
    distance: 0,
    scale: 1,
    x: 0,
    y: 0,
  });
  function settle() {
    if (zoom.get() < 1.05) {
      zoom.set(1);
      x.set(0);
      y.set(0);
      lock(false);
    } else lock(true);
  }
  const pan = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, g) =>
      e.nativeEvent.touches.length === 2 ||
      (zoom.get() > 1 && Math.hypot(g.dx, g.dy) > 4),
    onPanResponderGrant: (e) => {
      lock(true);
      gesture.set({
        distance: separation(e),
        scale: zoom.get(),
        x: x.get(),
        y: y.get(),
      });
    },
    onPanResponderMove: (e, g) => {
      const origin = gesture.get();
      const d = separation(e);
      if (d && origin.distance)
        zoom.set(
          Math.min(4, Math.max(1, (d / origin.distance) * origin.scale)),
        );
      const bound = (size: number, v: number) =>
        Math.sign(v) * Math.min(Math.abs(v), (size * (zoom.get() - 1)) / 2);
      x.set(bound(width, origin.x + g.dx));
      y.set(bound(height, origin.y + g.dy));
    },
    onPanResponderRelease: settle,
    onPanResponderTerminate: settle,
  });
  return (
    <View
      {...pan.panHandlers}
      style={{ width, height: "100%", overflow: "hidden" }}
    >
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel="Photo. Double tap to zoom"
        style={{ flex: 1 }}
        onPress={() => {
          const now = Date.now();
          if (now - lastTap.current < 320) {
            zoom.set(zoom.get() > 1 ? 1 : 2);
            settle();
          } else toggleControls?.();
          lastTap.current = now;
        }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, transform]}>
          <Image
            style={StyleSheet.absoluteFill}
            source={photo(id).uri}
            contentFit="contain"
            onError={() => missing(id)}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}
export function Gallery({
  photos,
  index,
  select,
  missing,
  open,
  toggleControls,
}: { open?: () => void; toggleControls?: () => void } & Media) {
  const [width, size] = useState(0),
    [locked, lock] = useState(false);
  const ref = useRef<FlatList<string>>(null);
  const position = useRef(index);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (width && position.current !== index) {
      position.current = index;
      ref.current?.scrollToOffset({
        offset: index * width,
        animated: !reduce && !open,
      });
    }
  }, [index, width, reduce, open]);
  return (
    <View
      style={{ flex: 1 }}
      onLayout={(e) => size(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <FlatList
          key={width}
          ref={ref}
          horizontal
          pagingEnabled
          scrollEnabled={!locked}
          data={photos}
          keyExtractor={(x) => x}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={index}
          initialNumToRender={1}
          windowSize={3}
          maxToRenderPerBatch={2}
          getItemLayout={(_, i) => ({
            index: i,
            length: width,
            offset: i * width,
          })}
          onMomentumScrollEnd={(e) => {
            lock(false);
            const n = Math.min(
              photos.length - 1,
              Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width)),
            );
            position.current = n;
            select(n);
          }}
          renderItem={({ item, index: i }) =>
            open ? (
              <Pressable
                style={{ width, height: "100%" }}
                accessibilityRole="imagebutton"
                accessibilityLabel={
                  "Open photo " + (i + 1) + " of " + photos.length
                }
                onPress={() => {
                  select(i);
                  open();
                }}
              >
                <Image
                  source={photo(item).uri}
                  recyclingKey={item}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  onError={() => missing(item)}
                />
              </Pressable>
            ) : (
              <ZoomPhoto
                key={item + ":" + String(index === i)}
                id={item}
                width={width}
                missing={missing}
                lock={lock}
                toggleControls={toggleControls}
              />
            )
          }
        />
      )}
      {open && photos.length > 1 && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: 18,
            bottom: 16,
            backgroundColor: "#101521CC",
            borderRadius: 16,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <Text
            style={{ ...white, fontSize: 12, fontVariant: ["tabular-nums"] }}
          >
            {index + 1} of {photos.length}
          </Text>
        </View>
      )}
    </View>
  );
}
export function Mosaic({
  photos,
  select,
  missing,
  open,
}: Media & { open: () => void }) {
  const t = useT();
  const tiles = mosaic(photos);
  function tile(n: number) {
    const item = tiles[n];
    if (!item) return null;
    return (
      <Pressable
        key={item.id}
        accessibilityLabel={"Open photo " + (item.index + 1)}
        accessibilityRole="imagebutton"
        style={{
          flex: 1,
          borderRadius: 12,
          overflow: "hidden",
          backgroundColor: t.wash,
        }}
        onPress={() => {
          select(item.index);
          open();
        }}
      >
        <Image
          source={photo(item.id).uri}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          onError={() => missing(item.id)}
        />
        {item.remaining > 0 && (
          <View
            style={{
              ...StyleSheet.absoluteFill,
              backgroundColor: "#10152188",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ ...white, fontSize: 19 }}>+{item.remaining}</Text>
          </View>
        )}
      </Pressable>
    );
  }
  return (
    <View>
      <View style={{ ...track, justifyContent: "space-between" }}>
        <Text style={{ fontSize: 19, fontWeight: "700", color: t.ink }}>
          Photos
        </Text>
        <Pressable
          accessibilityRole="button"
          style={{ paddingVertical: 13 }}
          onPress={open}
        >
          <Text style={{ color: t.link, fontWeight: "600" }}>
            View all · {photos.length}
          </Text>
        </Pressable>
      </View>
      <View
        style={{
          flexDirection: "row",
          height: tiles.length > 2 ? 204 : 154,
          gap: 5,
        }}
      >
        {tile(0)}
        {tiles.length === 2 ? (
          tile(1)
        ) : tiles.length > 2 ? (
          <View style={{ flex: 1, gap: 5 }}>
            {tile(1)}
            <View style={{ flex: 1, flexDirection: "row", gap: 5 }}>
              {tile(2)}
              {tile(3)}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
type ViewerProps = Media & {
  close: () => void;
  title: string;
  date: string;
  relive: boolean;
};
export function DetailViewer({
  close,
  title,
  date,
  relive,
  ...media
}: ViewerProps) {
  const { photos, index, select, missing } = media;
  const safe = useSafeAreaInsets(),
    reduce = useReducedMotion(),
    foreground = useForeground();
  const [controls, toggle] = useState(false),
    [playing, play] = useState(false),
    [seconds, speed] = useState(6),
    [ready, loaded] = useState("");
  const id = photos[index],
    last = index === photos.length - 1;
  const scale = useSharedValue(1);
  const movement = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const running = relive && playing && foreground && ready === id;
  useEffect(() => {
    if (!running) return;
    if (!reduce) scale.set(withTiming(1.035, { duration: seconds * 1000 }));
    const timer = setTimeout(() => {
      if (last) {
        play(false);
        toggle(true);
      } else select(index + 1);
    }, seconds * 1000);
    return () => {
      clearTimeout(timer);
      cancelAnimation(scale);
    };
  }, [running, index, select, seconds, last, reduce, scale]);
  useEffect(() => {
    scale.set(1);
  }, [id, scale]);
  function step(delta: number) {
    select(advance(index, photos.length, delta));
  }
  return (
    <Modal
      visible
      statusBarTranslucent
      animationType={reduce ? "none" : "fade"}
      onRequestClose={close}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#080808",
          paddingLeft: safe.left,
          paddingRight: safe.right,
        }}
      >
        {relive ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              controls ? "Hide slideshow controls" : "Show slideshow controls"
            }
            style={{ flex: 1, overflow: "hidden" }}
            onPress={() => toggle(!controls)}
          >
            <Animated.View style={[StyleSheet.absoluteFill, movement]}>
              <Image
                source={photo(id).uri}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                transition={reduce ? 0 : 560}
                onDisplay={() => loaded(id)}
                onError={() => missing(id)}
              />
            </Animated.View>
          </Pressable>
        ) : (
          <Gallery
            {...media}
            toggleControls={() => toggle((shown) => !shown)}
          />
        )}
        {controls && (
          <>
            <Animated.View
              entering={reduce ? undefined : FadeIn.duration(130)}
              style={{
                ...track,
                position: "absolute",
                top: safe.top + 10,
                left: 16 + safe.left,
                right: 16 + safe.right,
                justifyContent: "space-between",
              }}
            >
              <View
                style={{
                  maxWidth: "78%",
                  backgroundColor: "#080808BF",
                  borderRadius: 16,
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  gap: 2,
                }}
              >
                {relive && (
                  <Text style={{ ...white, fontSize: 16 }} numberOfLines={2}>
                    {title}
                  </Text>
                )}
                <Text style={{ ...white, fontSize: 13 }}>
                  {relive && date && date !== title ? date + "  ·  " : ""}
                  {index + 1} of {photos.length}
                </Text>
              </View>
              <CircleButton
                icon={X}
                label={relive ? "Close Relive" : "Close photo"}
                on={close}
              />
            </Animated.View>
            {photos.length > 1 && (
              <View
                style={{
                  ...track,
                  alignSelf: "center",
                  position: "absolute",
                  bottom: safe.bottom + 18,
                  backgroundColor: "#111319DF",
                  padding: 9,
                  borderRadius: 34,
                }}
              >
                <CircleButton
                  icon={ChevronLeft}
                  label="Previous photo"
                  on={() => step(-1)}
                />
                {relive && (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        playing ? "Pause" : last ? "Restart" : "Play"
                      }
                      onPress={() => {
                        if (last && !playing) select(0);
                        play(!playing);
                      }}
                      style={{
                        backgroundColor: "#2162CE",
                        borderRadius: 28,
                        width: 52,
                        height: 52,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {playing ? (
                        <Pause color="white" />
                      ) : last ? (
                        <RotateCcw color="white" />
                      ) : (
                        <Play color="white" fill="white" size={21} />
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        "Slide duration " + seconds + " seconds"
                      }
                      style={{
                        minWidth: 44,
                        minHeight: 44,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      onPress={() =>
                        speed(seconds === 6 ? 10 : seconds === 10 ? 4 : 6)
                      }
                    >
                      <Text style={white}>{seconds}s</Text>
                    </Pressable>
                  </>
                )}
                <CircleButton
                  icon={ChevronRight}
                  label="Next photo"
                  on={() => step(1)}
                />
              </View>
            )}
          </>
        )}
      </View>
    </Modal>
  );
}
