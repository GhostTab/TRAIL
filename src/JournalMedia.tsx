import React, { useState, useRef } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  View,
  Text,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, Images, X, Trash2, Star, Expand } from "lucide-react-native";
import { Image } from "expo-image";
import { File, Paths } from "expo-file-system";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import * as H from "expo-haptics";
import { IconButton } from "./kit";
import { useT, photo } from "./ui";
import { reorder } from "./journalModel";

export const keepsakeFile = (id: string) =>
  new File(Paths.document, "keepsake-" + id + ".jpg");
export function Viewer({ uri, close }: { uri: string; close: () => void }) {
  return (
    <Modal visible onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#080808" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close preview"
          onPress={close}
          style={{ alignSelf: "flex-end", padding: 14 }}
        >
          <X color="white" />
        </Pressable>
        <Image style={{ flex: 1 }} source={uri} contentFit="contain" />
      </SafeAreaView>
    </Modal>
  );
}

function Tile({
  id,
  index,
  active,
  select,
  move,
  lock,
}: {
  id: string;
  index: number;
  active: boolean;
  select: () => void;
  move: (to: number) => void;
  lock: (v: boolean) => void;
}) {
  const t = useT(),
    x = useSharedValue(0);
  const [held, hold] = useState(false);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  function release() {
    lock(false);
    hold(false);
    x.set(0);
  }
  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => held,
    onPanResponderMove: (_, g) => x.set(g.dx),
    onPanResponderRelease: (_, g) => {
      release();
      move(index + Math.round(g.dx / 60));
    },
    onPanResponderTerminate: release,
  });
  return (
    <Animated.View
      {...responder.panHandlers}
      style={[{ width: 60, zIndex: held ? 4 : 0 }, style]}
    >
      <Pressable
        accessibilityLabel={"Photo " + (index + 1)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityActions={[
          { name: "increment", label: "Move later" },
          { name: "decrement", label: "Move earlier" },
        ]}
        onAccessibilityAction={(e) =>
          move(index + (e.nativeEvent.actionName === "increment" ? 1 : -1))
        }
        onLongPress={() => {
          hold(true);
          lock(true);
          H.selectionAsync().catch(() => {});
        }}
        onTouchEnd={() => {
          if (held) release();
        }}
        onPress={select}
        style={{
          width: 56,
          padding: 2,
          borderRadius: 13,
          backgroundColor: held || active ? t.accent : "transparent",
        }}
      >
        <Image
          source={photo(id).uri}
          style={{ height: 52, borderRadius: 11 }}
          cachePolicy="memory-disk"
        />
      </Pressable>
    </Animated.View>
  );
}
export function JournalMedia({
  photos,
  update,
  pick,
}: {
  photos: string[];
  update: (keys: string[]) => void;
  pick: (camera: boolean) => void;
}) {
  const t = useT(),
    { width: screen } = useWindowDimensions();
  const [width, size] = useState(screen - 36),
    [index, focus] = useState(0),
    [full, expand] = useState(false),
    [locked, lock] = useState(false);
  const list = useRef<FlatList<string>>(null),
    strip = useRef<FlatList<string>>(null);
  const i = Math.min(index, photos.length - 1),
    id = photos[i];
  function select(n: number, scroll = true) {
    focus(n);
    if (scroll)
      list.current?.scrollToOffset({ offset: n * width, animated: false });
    strip.current?.scrollToOffset({
      offset: Math.max(0, n * 60 - width / 2 + 30),
      animated: false,
    });
  }
  return (
    <View
      style={{ gap: 9 }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        size(w);
        if (i >= 0)
          list.current?.scrollToOffset({ offset: i * w, animated: false });
      }}
    >
      {!!id && (
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: 8 }}>
          <View
            style={{
              borderRadius: 21,
              overflow: "hidden",
              backgroundColor: t.wash,
            }}
          >
            <FlatList
              ref={list}
              horizontal
              pagingEnabled
              data={photos}
              showsHorizontalScrollIndicator={false}
              initialNumToRender={1}
              windowSize={3}
              maxToRenderPerBatch={2}
              keyExtractor={(x) => x}
              getItemLayout={(_, n) => ({
                length: width,
                offset: n * width,
                index: n,
              })}
              onMomentumScrollEnd={(e) =>
                select(Math.round(e.nativeEvent.contentOffset.x / width), false)
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View full photo"
                  onPress={() => expand(true)}
                >
                  <Image
                    source={photo(item).uri}
                    style={{ width, height: Math.min(350, width * 0.83) }}
                    cachePolicy="memory-disk"
                  />
                </Pressable>
              )}
            />
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                bottom: 12,
                right: 12,
                backgroundColor: "#141822BD",
                borderRadius: 16,
                paddingHorizontal: 11,
                paddingVertical: 6,
                flexDirection: "row",
                gap: 7,
              }}
            >
              <Expand size={15} color="white" />
              <Text style={{ color: "white" }}>
                {i + 1} / {photos.length}
              </Text>
            </View>
          </View>
          {photos.length > 1 && (
            <FlatList
              horizontal
              data={photos}
              ref={strip}
              extraData={i}
              scrollEnabled={!locked}
              windowSize={3}
              initialNumToRender={7}
              showsHorizontalScrollIndicator={false}
              keyExtractor={(x) => x}
              renderItem={({ item, index: n }) => (
                <Tile
                  id={item}
                  index={n}
                  active={i === n}
                  lock={lock}
                  select={() => select(n)}
                  move={(to) => {
                    const a = reorder(photos, n, to);
                    update(a);
                    select(a.indexOf(item));
                  }}
                />
              )}
            />
          )}
          {full && <Viewer uri={photo(id).uri} close={() => expand(false)} />}
        </Animated.View>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {photos.length < 200 &&
          [Camera, Images].map((Icon, n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={n ? "Gallery" : "Camera"}
              onPress={() => pick(!n)}
              style={({ pressed }) => ({
                opacity: pressed ? 0.7 : 1,
                backgroundColor: t.wash,
                flex: 1,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                minHeight: id ? 46 : 72,
                gap: 6,
                flexDirection: width < 350 ? "column" : "row",
              })}
            >
              <Icon size={20} color={t.link} />
              <Text style={{ color: t.link, fontWeight: "600" }}>
                {n ? "Gallery" : "Camera"}
              </Text>
            </Pressable>
          ))}
        {!!id && (
          <>
            <IconButton
              label={i ? "Set cover" : "Cover photo"}
              icon={Star}
              active={!i}
              on={() => {
                update(reorder(photos, i, 0));
                select(0);
              }}
            />
            <IconButton
              label="Remove photo"
              icon={Trash2}
              on={() => {
                update(photos.filter((k) => k !== id));
                select(Math.max(0, Math.min(i, photos.length - 2)));
              }}
            />
          </>
        )}
      </View>
    </View>
  );
}
