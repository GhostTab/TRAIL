import React, { useEffect } from "react";
import { View, Text, Pressable, StyleSheet, PanResponder } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Eye, Shuffle, X, ArrowUpRight } from "lucide-react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { MemoryCaption } from "./MemoryCaption";
import { IconButton } from "./kit";
import { readable } from "./calendar";
import { photo, useT } from "./ui";
import type { Memory } from "./store";

export function MemoryDrop({
  memory,
  cover,
  location,
  revealed,
  open,
  reveal,
  dismiss,
  next,
  invalid,
}: {
  memory: Memory;
  cover: string;
  location?: string;
  revealed: boolean;
  open: () => void;
  reveal: () => void;
  dismiss: () => void;
  next?: () => void;
  invalid: () => void;
}) {
  const t = useT();

  const progress = useSharedValue(revealed ? 1 : 0);
  const gesture = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          !revealed &&
          Math.abs(g.dx) > 12 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 38) reveal();
        },
      }),
    [revealed, reveal],
  );
  useEffect(() => {
    progress.set(
      withTiming(revealed ? 1 : 0, {
        duration: 650,
        easing: Easing.inOut(Easing.cubic),
      }),
    );
  }, [progress, revealed]);
  const frost = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const expand = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + progress.value * 0.045 }],
  }));
  const caption = useAnimatedStyle(() => ({
    opacity: Math.max(0, (progress.value - 0.45) / 0.55),
    transform: [{ translateY: 12 * (1 - progress.value) }],
  }));
  const title = memory.title.trim() || location || memory.category;
  const source = { uri: photo(cover).uri };
  return (
    <View style={{ marginHorizontal: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text
          style={{ flex: 1, fontSize: 15, fontWeight: "600", color: t.ink }}
        >
          Memory Drop
        </Text>
        {revealed && next && (
          <IconButton
            icon={Shuffle}
            label="Rediscover another memory"
            on={next}
          />
        )}
        <IconButton icon={X} label="Dismiss Memory Drop" on={dismiss} />
      </View>
      <View
        style={{ borderRadius: 29, boxShadow: "0 6px 20px #123B721C" }}
        {...gesture.panHandlers}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            revealed
              ? "Open " + title + ", " + readable(memory.date)
              : "Reveal memory"
          }
          onPress={revealed ? open : reveal}
          style={{
            height: 222,
            overflow: "hidden",
            backgroundColor: t.wash,
            borderRadius: 29,
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, expand]}>
            <Image
              source={source}
              onError={invalid}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: t.wash },
              frost,
            ]}
          >
            <Image
              source={source}
              blurRadius={32}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={["#BCEAFF96", "#B0CFFF45", "#14284991"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0.9 }}
              style={[
                StyleSheet.absoluteFill,
                { justifyContent: "center", alignItems: "center" },
              ]}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 9,
                  paddingHorizontal: 18,
                  height: 48,
                  borderRadius: 24,
                  alignItems: "center",
                  backgroundColor: "#112949AB",
                  borderWidth: 1,
                  borderColor: "#FFFFFF55",
                }}
              >
                <Eye color="white" size={18} />
                <Text
                  style={{ color: "white", fontWeight: "600", fontSize: 15 }}
                >
                  Tap to reveal
                </Text>
              </View>
            </LinearGradient>
          </Animated.View>
          {revealed && (
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, caption]}
            >
              <LinearGradient
                colors={["transparent", "#061022E8"]}
                style={{
                  flex: 1,
                  justifyContent: "flex-end",
                  gap: 4,
                  padding: 19,
                  paddingRight: 46,
                }}
              >
                <Text style={{ color: "white", fontWeight: "500" }}>
                  {readable(memory.date)}
                </Text>
                <MemoryCaption title={title} location={location} overlay />
                <ArrowUpRight
                  color="white"
                  size={22}
                  style={{ position: "absolute", bottom: 22, right: 18 }}
                />
              </LinearGradient>
            </Animated.View>
          )}
        </Pressable>
      </View>
    </View>
  );
}
