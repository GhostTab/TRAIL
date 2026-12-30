import { useNetworkState } from "expo-network";
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TextInput,
  AccessibilityInfo,
  findNodeHandle,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  FadeOutDown,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import {
  Search,
  X,
  ChevronRight,
  Image as Picture,
  CircleAlert,
  Check,
  Info,
  WifiOff,
  type LucideIcon,
} from "lucide-react-native";
import * as H from "expo-haptics";
import { T, useT, Hero } from "./ui";
import type { Memory } from "./store";
import { readable } from "./calendar";
type Child = { children: React.ReactNode };
const enter = FadeInDown.duration(210).reduceMotion(ReduceMotion.System);
const exit = FadeOutDown.duration(150).reduceMotion(ReduceMotion.System);
export const metrics = {
  touch: 48,
  gutter: 18,
  gap: 12,
  radius: 22,
  shadow: "0 5px 20px #0C214514",
};
export function IconButton({
  icon: Icon,
  label,
  on,
  active = false,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  on: () => void;
  active?: boolean;
  danger?: boolean;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        H.selectionAsync().catch(() => {});
        on();
      }}
      style={({ pressed }) => ({
        width: metrics.touch,
        height: metrics.touch,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pressed ? 0.9 : 1 }],
        backgroundColor: active ? t.accent : pressed ? t.line : "transparent",
      })}
    >
      <Icon
        size={18}
        strokeWidth={1.9}
        color={danger ? t.danger : active ? "white" : t.ink}
      />
    </Pressable>
  );
}
export function Header({
  title,
  leading,
  children,
}: {
  title: string;
  leading?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.row}>
      {leading}
      <View style={{ flex: 1 }} accessibilityRole="header">
        <T size={26}>{title}</T>
      </View>
      {children}
    </View>
  );
}
export function Material({ children }: Child) {
  const t = useT();
  return (
    <View style={{ borderRadius: metrics.radius, boxShadow: metrics.shadow }}>
      <View
        style={{
          overflow: "hidden",
          borderRadius: metrics.radius,
          backgroundColor:
            Platform.OS === "ios"
              ? t.dark
                ? "#191919EB"
                : "#FFFFFFC9"
              : t.paper,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.dark ? "#FFFFFF24" : "#FFFFFFBF",
        }}
      >
        {Platform.OS === "ios" && (
          <BlurView
            tint={t.dark ? "dark" : "light"}
            intensity={65}
            style={StyleSheet.absoluteFill}
          />
        )}
        {children}
      </View>
    </View>
  );
}
export function Toolbar({ children }: Child) {
  return (
    <Material>
      <View style={[styles.row, { paddingHorizontal: 4, flexWrap: "wrap" }]}>
        {children}
      </View>
    </Material>
  );
}
export function Segments({
  items,
  index,
  on,
}: {
  items: { label: string; icon?: LucideIcon }[];
  index: number;
  on: (i: number) => void;
}) {
  const t = useT(),
    x = useSharedValue(index),
    reduced = useReducedMotion(),
    [w, width] = useState(0);
  useEffect(() => {
    x.set(reduced ? index : withSpring(index, { damping: 24, stiffness: 330 }));
  }, [index, x, reduced]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value * w }],
  }));
  return (
    <View
      style={{
        flexDirection: "row",
        borderRadius: 18,
        backgroundColor: t.wash,
      }}
      onLayout={(e) => width(e.nativeEvent.layout.width / items.length)}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 3,
            bottom: 3,
            left: 3,
            width: Math.max(0, w - 6),
            backgroundColor: t.paper,
            borderRadius: 15,
            boxShadow: "0 2px 6px #10214412",
          },
          style,
        ]}
      />
      {items.map(({ label, icon: Icon }, i) => (
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected: index === i }}
          key={label}
          onPress={() => {
            H.selectionAsync().catch(() => {});
            on(i);
          }}
          style={{
            flex: Icon ? undefined : 1,
            minWidth: 48,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {Icon ? (
            <Icon size={19} color={index === i ? t.link : t.sub} />
          ) : (
            <Text
              style={{
                fontWeight: "600",
                fontSize: 14,
                color: index === i ? t.link : t.sub,
              }}
            >
              {label}
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
export function SearchBar({
  value,
  set,
  label,
  submit,
  end,
}: {
  value: string;
  set: (x: string) => void;
  label: string;
  submit?: () => void;
  end?: React.ReactNode;
}) {
  const t = useT();
  return (
    <View
      style={[styles.row, { flex: 1, minWidth: 125, paddingLeft: 13, gap: 9 }]}
    >
      <Search color={t.sub} size={18} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={t.sub}
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={submit}
        value={value}
        onChangeText={set}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 50,
          color: t.ink,
          fontSize: 15,
        }}
      />
      {value ? (
        <IconButton icon={X} label="Clear search" on={() => set("")} />
      ) : (
        end
      )}
    </View>
  );
}
export function Action({
  icon: Icon,
  label,
  on,
  detail,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  on: () => void;
  detail?: string;
  danger?: boolean;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => [
        styles.row,
        {
          gap: 13,
          minHeight: 50,
          paddingHorizontal: 6,
          opacity: pressed ? 0.55 : 1,
        },
      ]}
    >
      <Icon size={19} color={danger ? t.danger : t.link} />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 15,
            fontWeight: "500",
            color: danger ? t.danger : t.ink,
          }}
        >
          {label}
        </Text>
        {!!detail && (
          <T size={13} muted>
            {detail}
          </T>
        )}
      </View>
      <ChevronRight color={t.sub} size={16} />
    </Pressable>
  );
}
export function Sheet({
  title,
  close,
  children,
  flushBottom = false,
}: { title: string; close: () => void; flushBottom?: boolean } & Child) {
  const t = useT(),
    insets = useSafeAreaInsets(),
    ref = useRef<React.ComponentRef<typeof Text>>(null),
    reduced = useReducedMotion();
  return (
    <Modal
      animationType={reduced ? "none" : "fade"}
      transparent
      statusBarTranslucent={flushBottom}
      navigationBarTranslucent={flushBottom}
      visible
      onRequestClose={close}
      onShow={() => {
        const id = findNodeHandle(ref.current);
        if (id) AccessibilityInfo.setAccessibilityFocus(id);
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#00000085",
          paddingTop: insets.top + 10,
        }}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <Animated.View
          accessibilityViewIsModal
          entering={enter}
          style={{
            backgroundColor: t.bg,
            width: "100%",
            maxWidth: 600,
            alignSelf: "center",
            maxHeight: "94%",
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            overflow: "hidden",
          }}
        >
          {Platform.OS === "ios" && (
            <BlurView
              intensity={48}
              tint={t.dark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View
            style={{
              height: 4,
              width: 38,
              borderRadius: 5,
              alignSelf: "center",
              backgroundColor: t.line,
              marginTop: 10,
            }}
          />
          <View style={[styles.row, { paddingHorizontal: 18 }]}>
            <Text
              accessibilityRole="header"
              ref={ref}
              style={{ flex: 1, color: t.ink, fontSize: 19, fontWeight: "700" }}
            >
              {title}
            </Text>
            <IconButton icon={X} label="Close" on={close} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              padding: metrics.gutter,
              gap: metrics.gap,
              paddingBottom: flushBottom
                ? insets.bottom + 12
                : insets.bottom + 24,
            }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Empty({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children?: React.ReactNode;
}) {
  const t = useT();
  return (
    <View style={{ alignItems: "center", paddingVertical: 28, gap: 10 }}>
      <Picture color={t.link} size={26} />
      <T size={19}>{title}</T>
      {!!detail && <T muted>{detail}</T>}
      {children}
    </View>
  );
}
export function Notice({
  text,
  retry,
  busy = false,
  error = false,
}: {
  text: string;
  retry?: () => void;
  busy?: boolean;
  error?: boolean;
}) {
  const t = useT(),
    Icon = /offline|tiles/i.test(text) ? WifiOff : error ? CircleAlert : Info;
  return (
    <View
      style={[
        styles.row,
        { padding: 10, gap: 9, backgroundColor: t.wash, borderRadius: 16 },
      ]}
      accessibilityLiveRegion="polite"
    >
      {busy ? (
        <ActivityIndicator color={t.link} />
      ) : (
        <Icon size={18} color={error ? t.danger : t.sub} />
      )}
      <View style={{ flex: 1 }}>
        <T size={14}>{text}</T>
      </View>
      {retry && (
        <Pressable
          accessibilityRole="button"
          onPress={retry}
          style={{ padding: 10 }}
        >
          <Text style={{ color: t.link }}>Retry</Text>
        </Pressable>
      )}
    </View>
  );
}
export function Card({
  m,
  title,
  on,
  list = false,
  organize,
}: {
  m: Memory;
  title: string;
  on: () => void;
  list?: boolean;
  organize?: () => void;
}) {
  const scale = useSharedValue(1),
    reduce = useReducedMotion();
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Animated.View style={motion}>
      <Pressable
        accessibilityRole="button"
        onPressIn={() => {
          if (organize && !reduce)
            scale.set(withTiming(0.952, { duration: 420 }));
        }}
        onPressOut={() => {
          if (!reduce)
            scale.set(withSpring(1, { damping: 16, stiffness: 290 }));
        }}
        onLongPress={
          organize
            ? () => {
                H.selectionAsync().catch(() => {});
                if (!reduce)
                  scale.set(withSpring(1, { damping: 12, stiffness: 340 }));
                organize();
              }
            : undefined
        }
        accessibilityHint={
          organize ? "Long press to manage collections" : undefined
        }
        accessibilityLabel={[title, readable(m.date)].join(" ")}
        onPress={on}
        style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1 })}
      >
        {list ? (
          <View style={[styles.row, { gap: 14 }]}>
            <View
              style={{
                width: 60,
                height: 60,
                overflow: "hidden",
                borderRadius: 10,
              }}
            >
              <Hero m={m} caption="" thumb artwork />
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              <T size={17}>{title}</T>
              <T muted size={13}>
                {[m.category, readable(m.date)].filter(Boolean).join(" · ")}
              </T>
            </View>
          </View>
        ) : (
          <Hero m={m} caption={title} />
        )}
      </Pressable>
    </Animated.View>
  );
}
type ActionSpec = { text: string; style?: string; onPress?: () => void };
type Event = {
  title: string;
  message?: string;
  actions?: ActionSpec[];
  kind?: "success" | "error" | "info" | "busy";
  undo?: () => void;
};
let emit: (e: Event) => void = () => {};
export const toast = (
  title: string,
  kind: Event["kind"] = "success",
  undo?: () => void,
) => emit({ title, kind, undo });
export function feedback(
  title: string,
  message?: string,
  actions?: ActionSpec[],
) {
  if (actions) emit({ title, message, actions });
  else
    toast(
      [title, message].filter(Boolean).join(" · "),
      /failed|unable|could not|unavailable/i.test(title) ? "error" : "success",
    );
}
export function Feedback() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const offline = isConnected === false || isInternetReachable === false;
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!offline && wasOffline.current) toast("Back online", "info");
    wasOffline.current = offline;
  }, [offline]);

  const [event, set] = useState<Event>(),
    t = useT(),
    { bottom } = useSafeAreaInsets();
  useEffect(() => {
    emit = (e) => {
      set((old) => (old?.actions ? old : e));
      AccessibilityInfo.announceForAccessibility(e.title);
    };
    return () => {
      emit = () => {};
    };
  }, []);
  useEffect(() => {
    if (!event || event.actions || event.kind === "busy") return;
    const timer = setTimeout(
      () => set(undefined),
      event.undo || event.kind === "error" ? 6500 : 3200,
    );
    return () => clearTimeout(timer);
  }, [event]);
  if (!event)
    return offline ? (
      <View
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: bottom + 92,
        }}
        pointerEvents="none"
      >
        <Notice text="Offline · Your memories are available" />
      </View>
    ) : null;
  const { title, message, actions, kind, undo } = event;
  const cancel = () => {
    set(undefined);
    actions?.find((a) => a.style === "cancel")?.onPress?.();
  };
  if (actions)
    return (
      <Sheet title={title} close={cancel}>
        {!!message && <T muted>{message}</T>}
        {actions.map((a) => (
          <Pressable
            accessibilityRole="button"
            key={a.text}
            style={{
              minHeight: 50,
              borderRadius: 18,
              backgroundColor: t.paper,
              alignItems: "center",
              justifyContent: "center",
            }}
            onPress={() => {
              set(undefined);
              a.onPress?.();
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: a.style === "destructive" ? t.danger : t.link,
              }}
            >
              {a.text}
            </Text>
          </Pressable>
        ))}
      </Sheet>
    );
  const Icon = kind === "error" ? CircleAlert : kind === "info" ? Info : Check;
  return (
    <Animated.View
      entering={enter}
      exiting={exit}
      style={{ position: "absolute", left: 18, right: 18, bottom: bottom + 96 }}
    >
      <Material>
        <View style={[styles.row, { padding: 14, gap: 12 }]}>
          {kind === "busy" ? (
            <ActivityIndicator />
          ) : (
            <Icon size={20} color={kind === "error" ? t.danger : t.link} />
          )}
          <View style={{ flex: 1 }}>
            <T size={14}>{title}</T>
          </View>
          {undo && (
            <Pressable
              onPress={() => {
                set(undefined);
                undo();
              }}
              accessibilityRole="button"
              style={{ padding: 10 }}
            >
              <Text style={{ color: t.link }}>Undo</Text>
            </Pressable>
          )}
        </View>
      </Material>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
