import React, { useCallback, useEffect, useState, useRef } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type LayoutChangeEvent,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  AccessibilityInfo,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  ArrowLeft,
  Camera,
  Check,
  Coffee,
  Compass,
  Landmark,
  Music,
  Sun,
  Trees,
  X,
  Sparkles,
} from "lucide-react-native";
import Animated, {
  FadeInDown,
  FadeIn,
  useAnimatedStyle,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  useDerivedValue,
  useAnimatedScrollHandler,
  withTiming,
  withSpring,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import * as H from "expo-haptics";
import { type repository } from "./store";
import { type Draft } from "./Editor";
import { useT, photo } from "./ui";
import { GlassButton } from "./GlassButton";
import { Action, IconButton, Notice } from "./kit";
import { DatePicker } from "./DatePicker";
import {
  resume,
  advance,
  previous,
  interests,
  guideLines,
  type Answers,
} from "./journey";
import { TrailDialogue } from "./TrailDialogue";
import { mascotPosition } from "./mascotPosition";
import Welcome from "./Welcome";
import { useForeground, type Expression } from "./TrailMascot";
import { JourneyLine } from "./JourneyLine";
const icons = [Coffee, Music, Compass, Landmark, Trees, Sun, Sparkles];
function Option({
  item,
  i,
  active,
  on,
}: {
  item: string;
  i: number;
  active: boolean;
  on: () => void;
}) {
  const t = useT(),
    Icon = icons[i],
    scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Animated.View style={motion}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: active }}
        onPressIn={() => scale.set(withSpring(0.975))}
        onPressOut={() => scale.set(withSpring(1))}
        onPress={() => {
          H.selectionAsync().catch(() => {});
          on();
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minHeight: 53,
          padding: 13,
          borderRadius: 19,
          backgroundColor: active ? t.accent : t.paper,
        }}
      >
        <Icon size={20} color={active ? "white" : t.link} />
        <Text
          style={{
            flex: 1,
            fontSize: 15,
            fontWeight: "500",
            color: active ? "white" : t.ink,
          }}
        >
          {item}
        </Text>
        {active && (
          <Animated.View
            entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}
          >
            <Check color="white" size={18} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}
export default function Onboarding({
  repo,
  start,
  exit,
}: {
  repo: ReturnType<typeof repository>;
  start: Draft;
  exit: () => void;
}) {
  const t = useT(),
    { height, width } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [a, update] = useState<Answers>(() =>
    resume(repo, {
      step: 0,
      name: repo.get("name"),
      likes: JSON.parse(repo.get("likes") || "[]"),
      m: start.m,
      include: false,
      previous: 4,
    }),
  );
  const { step, name, likes, m, p, include } = a;

  const [error, warn] = useState(""),
    [busy, loading] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null),
    saving = useRef(false);
  const identity = name.trim();
  const foreground = useForeground();
  const [leaving, leave] = useState(false);
  const [sentence, setSentence] = useState(0);
  const lines = guideLines(identity);
  const last = sentence === lines.length - 1;
  const guideExpressions: Expression[] = [
    "curious",
    "thinking",
    "happy",
    "listening",
    "speaking",
    "happy",
    "curious",
    "excited",
  ];
  const heading = [
    "Trail. Every memory leaves a trail",
    "What should I call you?",
    "What do you love to remember?",
    "",
    "What would you like to keep?",
    lines[sentence],
  ][step];
  const intro = [
    "",
    "Hey there!",
    identity ? "Nice to meet you, " + identity + "!" : "Nice to meet you!",
    "",
    "Tell me a little more.",
    "",
  ][step];
  const single = step === 5;
  const right = step === 2 || step === 4;
  const lane = Math.min(width * 0.23, step === 1 || single ? 104 : 82);
  const [stage, setStage] = useState({
    left: 0,
    top: safe.top + 48,
    width,
    height: Math.max(1, height - safe.top - safe.bottom - 140),
  });
  const [origin, setOrigin] = useState(0);
  const [dialogueHeight, setDialogueHeight] = useState(84);
  const [attention, attend] = useState<number>();
  const speechBeat = useSharedValue(0);
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = e.contentOffset.y;
  });
  function viewport(event: LayoutChangeEvent) {
    const layout = event.nativeEvent.layout;
    setStage({
      left: safe.left + (width - safe.left - safe.right - layout.width) / 2,
      top: safe.top + layout.y,
      width: layout.width,
      height: layout.height,
    });
  }
  const [activity, wake] = useState(0);
  const [focused, focus] = useState(false);
  const [cursor, select] = useState(name.length);
  const [scrollX, setScrollX] = useState(0);
  const [prefixWidth, measure] = useState(0);
  const [inputWidth, resize] = useState(1);
  const [crossing, setCrossing] = useState(false);
  useEffect(() => {
    if (!crossing) return;
    const timer = setTimeout(() => setCrossing(false), 380);
    return () => clearTimeout(timer);
  }, [crossing, step]);
  const [paused, pause] = useState(false);
  const [blink, blinkNow] = useState(0);
  const [firstLetter, nod] = useState(0);
  const [reaction, respond] = useState<Expression>();
  const [speaking, speak] = useState(step > 0 && !reduce);
  const greeted = useCallback(
    () => respond((value) => (value === "happy" ? undefined : value)),
    [respond],
  );
  const finish = useCallback(() => {
    speak(false);
    greeted();
  }, [greeted]);
  const advanceLine = useCallback(() => {
    if (last) return;
    setSentence(sentence + 1);
    speak(!reduce);
    blinkNow((v) => v + 1);
    wake((v) => v + 1);
  }, [sentence, last, reduce, blinkNow, wake, speak, setSentence]);
  useEffect(() => {
    if (!foreground || leaving || !single || speaking || last || reduce) return;
    const timer = setTimeout(advanceLine, Math.max(850, heading.length * 20));
    return () => clearTimeout(timer);
  }, [
    foreground,
    leaving,
    single,
    speaking,
    last,
    reduce,
    advanceLine,
    heading,
  ]);
  function observe() {
    wake((v) => v + 1);
    pause(false);
    respond(undefined);
  }
  useEffect(() => {
    if (!focused || step !== 1) return;
    const timer = setTimeout(() => {
      pause(true);
      blinkNow((v) => v + 1);
    }, 1500);
    const think = setTimeout(() => respond("thinking"), 3800);
    return () => {
      clearTimeout(timer);
      clearTimeout(think);
    };
  }, [activity, focused, step]);
  useEffect(() => {
    if (!reaction || (reaction === "happy" && speaking)) return;
    const timer = setTimeout(
      () => respond(undefined),
      reaction === "surprised" ? 850 : 1150,
    );
    return () => clearTimeout(timer);
  }, [reaction, speaking]);
  const listening = step === 1 && focused && !paused;
  function expression(): Expression {
    if (leaving) return "happy";
    if (error) return "confused";
    if (reaction) return reaction;
    if (busy) return "thinking";
    if (single) return guideExpressions[sentence];
    if (step === 0) return "idle";
    if (listening) return "listening";
    if (speaking) return "speaking";
    if (step === 1 && paused) return "curious";
    return "listening";
  }

  const targetY =
    origin +
    dialogueHeight / 2 +
    (listening ? 9 : attention !== undefined ? 5 : 0);
  const diameter = listening
    ? lane * 0.81
    : attention !== undefined
      ? lane * 0.85
      : lane - 8;
  const aim = useSharedValue(targetY);
  const scale = useSharedValue(diameter);
  const side = useSharedValue(right ? 1 : 0);
  useEffect(() => {
    aim.set(withTiming(targetY, { duration: 260 }));
    scale.set(withSpring(diameter, { duration: 320, dampingRatio: 0.95 }));
    side.set(withTiming(right ? 1 : 0, { duration: 340 }));
  }, [aim, scale, side, targetY, diameter, right]);
  const destination = useDerivedValue(() => {
    return mascotPosition(
      stage,
      side.value,
      lane,
      Math.min(scale.value, Math.max(0, 2 * (aim.value - offset.value - 6))),
      aim.value - offset.value,
    );
  });
  const gaze = right ? -1 : 1;
  function change(part: Partial<Answers>) {
    wake((v) => v + 1);
    if (part.m?.photos.length && !m.photos.length) respond("happy");
    const next = { ...a, ...part };
    update(next);
    try {
      repo.set("journey", JSON.stringify(next));
      warn("");
    } catch {
      warn("Progress could not be saved. Check device storage.");
    }
  }
  function move(next: Answers) {
    setSentence(0);
    setCrossing(!reduce);
    setScrollX(0);
    if (next.step === 1) select(next.name.length);
    attend(undefined);
    pause(false);
    speak(next.step > 0 && !reduce);
    focus(false);
    respond(
      !reduce && step === 1 && next.step === 2 && identity
        ? "happy"
        : undefined,
    );
    Keyboard.dismiss();
    change(next);
  }
  function back() {
    if (busy || saving.current) return true;
    if (step > 0) {
      move(previous(a));
      return true;
    }
    if (start.replay) {
      repo.set("journey", "");
      exit();
      return true;
    }
    return false;
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      back,
    );
    return () => subscription.remove();
  });
  useEffect(() => {
    offset.set(0);
    scroll.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(
      [intro, heading].filter(Boolean).join(" "),
    );
  }, [step, heading, intro, offset]);
  function proceed(skip = false) {
    if (busy || saving.current) return;
    if (step === 1 && !skip && name.length && !identity) {
      attend(undefined);
      warn("Try a name or tap Skip.");
      return;
    }
    if (step < 5) {
      move(advance(a, skip));
      return;
    }
    saving.current = true;
    try {
      repo.completeJourney(
        identity,
        likes,
        include ? { ...m, updated: Date.now() } : undefined,
        include ? p : undefined,
      );
      H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {});
      if (reduce) exit();
      else leave(true);
    } catch {
      saving.current = false;
      warn("Unable to save. Check device storage and try again.");
    }
  }
  async function pick() {
    loading(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (result.assets?.[0]) {
        const id = randomUUID();
        new File(result.assets[0].uri).copy(photo(id));
        change({ m: { ...m, photos: [id] } });
      }
    } catch {
      warn("Could not add the photo. Try another one or continue without it.");
    } finally {
      loading(false);
    }
  }
  const cta = [
    "Start exploring",
    "Continue",
    "Continue",
    "",
    p || m.date || m.notes.trim() || m.photos.length
      ? "Keep this memory"
      : "Continue",
    "Let's get started",
  ][step];
  function submit() {
    proceed(step === 4 && !(p || m.date || m.notes.trim() || m.photos.length));
  }
  return (
    <Welcome
      launch={step === 0 && !start.replay}
      next={() => proceed()}
      destination={destination}
      onArrival={leaving ? exit : undefined}
      face={{
        interactive: !crossing && !leaving,
        expression: expression(),
        activity,
        firstLetter,
        blinkSignal: blink,
        isSpeaking: speaking,
        speechBeat,
        gazeTarget: {
          x: listening
            ? Math.max(
                -1,
                Math.min(1, (2 * (prefixWidth - scrollX)) / inputWidth - 1),
              )
            : reaction === "happy"
              ? 0
              : (attention ?? gaze * 0.82),
          y: listening
            ? 1
            : speaking
              ? 0
              : attention !== undefined
                ? 0.95
                : 0.5,
        },
      }}
    >
      {step > 0 && (
        <LinearGradient
          onTouchStart={() => wake((v) => v + 1)}
          colors={[
            "transparent",
            t.dark ? "#17171766" : "#E5EEFF66",
            "transparent",
          ]}
          style={{ flex: 1 }}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                top: "50%",
                marginTop: -175,
                left: -12,
                right: -12,
              },
              {
                opacity: 0.13,
                transform: [
                  { translateY: -height * 0.17 },
                  { rotate: "-12deg" },
                ],
              },
            ]}
          >
            <JourneyLine step={5} wide />
          </Animated.View>
          <SafeAreaView style={{ flex: 1 }}>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <View
                style={{
                  flex: 1,
                  alignSelf: "center",
                  width: "100%",
                  maxWidth: 540,
                }}
              >
                {step > 0 && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 12,
                      gap: 8,
                    }}
                  >
                    <GlassButton
                      variant="icon"
                      icon={ArrowLeft}
                      label="Go back"
                      on={back}
                    />
                    <View style={{ flex: 1 }}>
                      <JourneyLine step={step < 3 ? step + 1 : step} />
                    </View>
                    <GlassButton label="Skip" on={() => proceed(true)} />
                  </View>
                )}
                <Animated.ScrollView
                  onLayout={viewport}
                  onScroll={onScroll}
                  scrollEventThrottle={16}
                  ref={scroll}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={{
                    flexGrow: 1,
                    paddingHorizontal: 24,
                    paddingVertical: height < 680 ? 10 : 22,
                    justifyContent:
                      single || step === 1 ? "center" : "flex-start",
                  }}
                >
                  <Animated.View
                    key={single ? "line" + sentence : step}
                    onLayout={(e) => setOrigin(e.nativeEvent.layout.y)}
                    entering={FadeInDown.duration(320).reduceMotion(
                      ReduceMotion.System,
                    )}
                    style={{ gap: 18 }}
                  >
                    <View
                      style={{
                        minHeight: lane + 8,
                        justifyContent: "center",
                        paddingLeft: right ? 0 : lane - 10,
                        paddingRight: right ? lane - 10 : 0,
                      }}
                      onLayout={(e) =>
                        setDialogueHeight(e.nativeEvent.layout.height)
                      }
                    >
                      <TrailDialogue
                        intro={intro}
                        question={heading}
                        guide={single}
                        advanceable={single && !last}
                        speaking={speaking}
                        finish={single && !speaking ? advanceLine : finish}
                        greeted={greeted}
                        speechBeat={speechBeat}
                      />
                    </View>
                    <View
                      style={{ gap: 18 }}
                      onTouchStart={(e) => {
                        if (step === 1 || single) return;
                        const fraction = Math.max(
                          0,
                          Math.min(
                            1,
                            (e.nativeEvent.pageX - stage.left) / stage.width,
                          ),
                        );
                        attend(
                          gaze *
                            (0.4 + 0.6 * (right ? 1 - fraction : fraction)),
                        );
                      }}
                    >
                      {step === 1 && (
                        <View>
                          <View
                            pointerEvents="none"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            style={{
                              position: "absolute",
                              height: 1,
                              width: "100%",
                              overflow: "hidden",
                              opacity: 0,
                            }}
                          >
                            <Text
                              style={{ fontSize: 23, width: 3000 }}
                              numberOfLines={1}
                              onTextLayout={(e) =>
                                measure(e.nativeEvent.lines[0]?.width ?? 0)
                              }
                            >
                              {name.slice(0, cursor) || "\u200b"}
                            </Text>
                          </View>
                          <TextInput
                            onLayout={(e) =>
                              resize(Math.max(1, e.nativeEvent.layout.width))
                            }
                            onFocus={() => {
                              focus(true);
                              observe();
                            }}
                            onBlur={() => focus(false)}
                            onScroll={(e) =>
                              setScrollX(e.nativeEvent.contentOffset.x)
                            }
                            onSelectionChange={(e) => {
                              select(e.nativeEvent.selection.end);
                              if (focused) observe();
                            }}
                            value={name}
                            placeholder="Your name"
                            accessibilityLabel="Your name"
                            autoCapitalize="words"
                            autoCorrect={false}
                            maxLength={48}
                            returnKeyType="next"
                            onSubmitEditing={() => proceed()}
                            placeholderTextColor={t.sub}
                            onChangeText={(value) => {
                              finish();
                              if (!name && value) nod((v) => v + 1);
                              observe();
                              change({ name: value });
                            }}
                            style={{
                              paddingVertical: 14,
                              paddingHorizontal: 0,
                              fontSize: 23,
                              borderBottomWidth: 1.5,
                              borderColor: t.link,
                              color: t.ink,
                            }}
                          />
                        </View>
                      )}
                      {step === 2 && (
                        <View style={{ gap: 8 }}>
                          {interests.map((item, i) => (
                            <Option
                              key={item}
                              i={i}
                              item={item}
                              active={likes.includes(item)}
                              on={() => {
                                finish();
                                respond(
                                  likes.includes(item) ? "curious" : "excited",
                                );
                                change({
                                  likes: likes.includes(item)
                                    ? likes.filter((k) => k !== item)
                                    : i === 6
                                      ? [item]
                                      : [
                                          ...likes.filter(
                                            (k) => k !== interests[6],
                                          ),
                                          item,
                                        ],
                                });
                              }}
                            />
                          ))}
                        </View>
                      )}
                      {step === 4 && (
                        <>
                          <DatePicker
                            label="When was it?"
                            value={m.date}
                            set={(date) => {
                              respond("happy");
                              change({ m: { ...m, date } });
                            }}
                          />
                          <TextInput
                            onFocus={finish}
                            multiline
                            value={m.notes}
                            onChangeText={(notes) =>
                              change({ m: { ...m, notes } })
                            }
                            maxLength={5000}
                            placeholder="A detail you still remember…"
                            placeholderTextColor={t.sub}
                            accessibilityLabel="Memory note"
                            textAlignVertical="top"
                            style={{
                              minHeight: 110,
                              fontSize: 16,
                              color: t.ink,
                              padding: 18,
                              backgroundColor: t.paper,
                              borderRadius: 20,
                            }}
                          />
                          {m.photos[0] && photo(m.photos[0]).exists ? (
                            <View>
                              <Image
                                source={photo(m.photos[0]).uri}
                                style={{ height: 176, borderRadius: 16 }}
                              />
                              <View
                                style={{
                                  position: "absolute",
                                  top: 8,
                                  right: 8,
                                  backgroundColor: t.paper,
                                  borderRadius: 24,
                                }}
                              >
                                <IconButton
                                  icon={X}
                                  label="Remove photo"
                                  on={() => change({ m: { ...m, photos: [] } })}
                                />
                              </View>
                            </View>
                          ) : (
                            <Action
                              icon={Camera}
                              label="Add a photo"
                              on={pick}
                            />
                          )}
                        </>
                      )}
                    </View>
                  </Animated.View>
                </Animated.ScrollView>
                <View
                  style={{ paddingHorizontal: 24, paddingVertical: 14, gap: 8 }}
                >
                  {!!error && <Notice text={error} error />}
                  {single && (!last || speaking) ? (
                    <View style={{ height: 58 }} />
                  ) : busy ? (
                    <Notice text="One moment…" busy />
                  ) : (
                    <GlassButton
                      key={step}
                      variant="primary"
                      label={cta}
                      on={submit}
                    />
                  )}
                </View>
              </View>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </LinearGradient>
      )}
    </Welcome>
  );
}
