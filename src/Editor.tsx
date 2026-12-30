import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  AppState,
  ActivityIndicator,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useSharedValue,
  useReducedMotion,
} from "react-native-reanimated";
import {
  X,
  Camera,
  Images,
  Tag,
  MapPin,
  Layers,
  Ticket,
  Heart,
  Trash2,
} from "lucide-react-native";
import { randomUUID as uuid } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as Picker from "expo-image-picker";
import * as H from "expo-haptics";
import { Image } from "expo-image";
import { B, Field, Row, T, photo, useT } from "./ui";
import { IconButton, Action, Sheet, Notice, feedback, toast } from "./kit";
import {
  Visit,
  Place,
  type Memory,
  type Point,
  type repository,
} from "./store";
import { DatePicker, formatDate } from "./DatePicker";
import { LocationPicker, manual } from "./maps";
import { locate } from "./locate";
import { TrailMascot, type Expression } from "./TrailMascot";
import { TrailDialogue } from "./TrailDialogue";
import { JournalMedia, Viewer, keepsakeFile } from "./JournalMedia";
import { meaningful, metadata, type Keepsake } from "./journalModel";
import { readMarks, toggleMark } from "./placeStatus";
export const categories: Record<string, string[]> = {
  Place: ["Story"],
  "Everyday life": [],
  "Food and cafés": ["Food or drink", "Occasion"],
  Events: ["Event", "Venue"],
  "Friends and family": [],
  Relationships: [],
  Education: ["School", "Course"],
  "Personal milestones": ["Achievement", "Reflection"],
  Hobbies: ["Activity"],
  Movies: ["Movie title", "Theater"],
  Restaurant: ["Dishes", "Occasion"],
  Café: ["Drinks", "Atmosphere"],
  Concert: [
    "Artist",
    "Event",
    "Venue",
    "Tour",
    "Setlist",
    "Favorite performance",
  ],
  Landmark: ["Story"],
  Travel: ["Destination"],
  Museum: ["Exhibition"],
  Sports: ["Teams", "Event"],
  Festival: ["Highlights"],
  Adventure: ["Activity"],
  Other: ["Details"],
};
const toggle = (a: string[], k: string) =>
  a.includes(k) ? a.filter((x) => x !== k) : [...a, k];
export const blank = (): Memory => ({
  id: uuid(),
  title: "",
  category: "Place",
  date: "",
  end: "",
  place: null,
  notes: "",
  companions: "",
  rating: "",
  details: {},
  photos: [],
  albums: [],
  created: Date.now(),
  updated: Date.now(),
});
export type Draft = {
  m: Memory;
  p?: Point;
  onboarding?: boolean;
  replay?: boolean;
  items?: Keepsake[];
  favorite?: boolean;
  visited?: boolean;
  resumed?: boolean;
};
type Props = {
  repo: ReturnType<typeof repository>;

  start: Draft;
  exit: () => void;
};

function Welcome({ resumed }: { resumed?: boolean }) {
  const [speaking, speak] = useState(true),
    beat = useSharedValue(0);
  const finish = React.useCallback(() => speak(false), []);
  return (
    <Animated.View
      exiting={FadeOut.duration(160)}
      style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
    >
      <TrailMascot
        size={50}
        expression={resumed ? "happy" : "curious"}
        isSpeaking={speaking}
        speechBeat={beat}
      />
      <View style={{ flex: 1 }}>
        <TrailDialogue
          compact
          speechBeat={beat}
          speaking={speaking}
          finish={finish}
          intro=""
          question={
            resumed
              ? "Welcome back. Where were we?"
              : "What would you like to remember?"
          }
        />
      </View>
    </Animated.View>
  );
}
export default function Editor({ repo, start, exit }: Props) {
  const t = useT(),
    reduce = useReducedMotion();
  const [{ places, collections, memories }] = useState(repo.read);
  const [marks] = useState(() => readMarks(repo));
  const [locations] = useState(() => [
    ...new Map(
      [...Object.values(marks).map((x) => x.point), ...places].map((p) => [
        p.id,
        p,
      ]),
    ).values(),
  ]);
  const editing = memories.some((x) => x.id === start.m.id);
  const [form, set] = useState<Draft>(() => ({
    ...start,
    items:
      start.items ?? JSON.parse(repo.get("keepsakes." + start.m.id) || "[]"),
    favorite:
      start.favorite ??
      JSON.parse(repo.get("library.likes") || "[]").includes(start.m.id),
  }));
  const { m, p, items = [], favorite, visited } = form;
  const [sheet, show] = useState(""),
    [error, warn] = useState(""),
    [full, expand] = useState(false),
    [preview, view] = useState(""),
    [busy, working] = useState(false),
    [saved, celebrate] = useState(false),
    [face, react] = useState<Expression | undefined>(
      start.resumed ? "happy" : undefined,
    ),
    [hint, suggest] = useState<ReturnType<typeof metadata>>({
      date: undefined,
      coords: undefined,
    });
  const dirty = useRef(false),
    locked = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const meaningfulContent = meaningful(m, items);
  const key = "keepsakes." + m.id;
  function update(data: Partial<Draft>) {
    dirty.current = true;
    warn("");
    set((old) => ({ ...old, ...data }));
  }
  function patch(data: Partial<Memory>) {
    dirty.current = true;
    warn("");
    set((old) => ({ ...old, m: { ...old.m, ...data } }));
  }
  function detail(k: string, v: string) {
    patch({ details: { ...m.details, [k]: v } });
  }
  function pin(point?: Point) {
    update({ p: point, visited: false });
    if (point) react("curious");
  }
  useEffect(() => {
    if (!face) return;
    const id = setTimeout(() => react(undefined), 1300);
    return () => clearTimeout(id);
  }, [face]);
  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(exit, reduce ? 250 : 700);
    return () => clearTimeout(id);
  }, [saved, exit, reduce]);
  useEffect(() => {
    if (!dirty.current || saved) return;
    function stash() {
      if (!dirty.current) return;
      try {
        repo.stash(JSON.stringify(form));
      } catch {
        warn("Draft could not be saved. Check device storage.");
      }
    }
    timer.current = setTimeout(stash, 350);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") stash();
    });
    return () => {
      clearTimeout(timer.current);
      sub.remove();
    };
  }, [form, repo, saved]);
  // Only private files owned by this editor use this prefix. Retain both saved and draft attachments.
  useEffect(() => {
    try {
      const keep = new Set([
        ...repo.keepsakeIds(),
        ...(start.items ?? []).map((k) => k.id),
      ]);
      for (const file of Paths.document.list()) {
        const id = /^keepsake-([a-f0-9-]{36})\.jpg$/i.exec(file.name)?.[1];
        if (id && file instanceof File && !keep.has(id)) file.delete();
      }
    } catch {
      /* Retry on a later editor session. */
    }
  }, [repo, start]);
  function cancel() {
    if (locked.current) return;
    if (!dirty.current && !start.resumed) return exit();
    feedback("Leave this memory?", undefined, [
      { text: "Continue editing" },
      { text: "Save draft", onPress: () => leave(true) },
      {
        text: "Discard draft",
        style: "destructive",
        onPress: () => leave(false),
      },
    ]);
  }
  function leave(keep: boolean) {
    try {
      if (keep) repo.stash(JSON.stringify(form));
      else repo.clear();
      dirty.current = false;
      clearTimeout(timer.current);
      if (keep) toast("Draft saved");
      exit();
    } catch {
      warn("Could not update the draft. Please try again.");
    }
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      cancel();
      return true;
    });
    return () => sub.remove();
  });
  const fields = Object.prototype.hasOwnProperty.call(categories, m.category)
    ? categories[m.category]
    : categories.Other;
  function save(updated: number) {
    if (locked.current || !meaningfulContent) return;
    if (p && !Place.safeParse(p).success)
      return warn("Name the location or remove it before saving.");
    const record = {
      ...m,
      details: Object.fromEntries(
        Object.entries(m.details).filter(([k, v]) => k === "Time" || v !== ""),
      ),
      place: p?.id ?? null,
      title:
        m.title.trim() ||
        (fields.includes("Event") && m.details.Event?.trim()) ||
        (fields.includes("Movie title") && m.details["Movie title"]?.trim()) ||
        "",
      updated,
      albums: m.albums.filter((id) => collections.some((c) => c.id === id)),
    };
    if (!Visit.safeParse(record).success)
      return warn("Check the category, dates and rating before saving.");
    locked.current = true;
    Keyboard.dismiss();
    try {
      const likes = new Set<string>(
        JSON.parse(repo.get("library.likes") || "[]"),
      );
      if (favorite) likes.add(m.id);
      else likes.delete(m.id);
      const settings: Record<string, string> = {
        [key]: JSON.stringify(items),
        "library.likes": JSON.stringify([...likes]),
      };
      const latest = readMarks(repo);
      if (p && visited && !latest[p.id]?.flags.includes("Visited"))
        settings["map.marks"] = JSON.stringify(
          toggleMark(latest, p, "Visited", m.date),
        );
      repo.save(record, p, false, settings);
      dirty.current = false;
      clearTimeout(timer.current);
      celebrate(true);
      H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      locked.current = false;
      warn("Couldn’t save this memory. Check storage and retry.");
    }
  }
  async function pick(camera: boolean, privateItem = false) {
    if (locked.current) return;
    locked.current = true;
    working(true);
    show("");
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        warn("Camera access is off. You can still choose photos from Gallery.");
        return;
      }
      const options: Picker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 0.9,
        exif: !privateItem,
      };
      const r = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync({
            ...options,
            allowsMultipleSelection: !privateItem,
            selectionLimit: privateItem ? 1 : 200 - m.photos.length,
            orderedSelection: true,
          });
      if (!r.assets?.length) return;
      const ids: string[] = [];
      for (const a of r.assets.slice(
        0,
        privateItem ? 1 : 200 - m.photos.length,
      )) {
        const id = uuid();
        new File(a.uri).copy(privateItem ? keepsakeFile(id) : photo(id));
        ids.push(id);
        if (ids.length % 8 === 0)
          await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (privateItem)
        update({ items: [...items, { id: ids[0], caption: "" }] });
      else {
        patch({ photos: [...m.photos, ...ids] });
        const info = r.assets.map((a) => metadata(a.exif));
        suggest({
          date: info.find((x) => x.date)?.date,
          coords: info.find((x) => x.coords)?.coords,
        });
      }
      react("curious");
    } catch {
      warn("Photo unavailable. Check access and free space.");
    } finally {
      locked.current = false;
      working(false);
    }
  }
  const options = [
    ...new Set([
      ...Object.keys(categories),
      ...memories.map((x) => x.category),
    ]),
  ];
  const intro = !editing && !meaningfulContent && !face;
  const setDate = (date: string) =>
    patch({ date, end: date && date <= m.end ? m.end : "" });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.paper.slice(0, 7) }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 14,
          minHeight: 56,
        }}
      >
        <View style={{ width: 72, alignItems: "flex-start" }}>
          <IconButton label="Close" icon={X} on={cancel} />
        </View>
        <Text style={{ color: t.ink, fontSize: 18, fontWeight: "600" }}>
          {editing ? "Edit memory" : "New memory"}
        </Text>
        <Pressable
          disabled={!meaningfulContent || busy || saved}
          accessibilityRole="button"
          accessibilityState={{ disabled: !meaningfulContent || busy || saved }}
          onPress={() => save(Date.now())}
          style={({ pressed }) => ({
            width: 72,
            minHeight: 40,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: meaningfulContent ? t.accent : t.wash,
            borderRadius: 22,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          {busy ? (
            <ActivityIndicator color={t.link} />
          ) : (
            <Text
              style={{
                color: meaningfulContent ? "white" : t.sub,
                fontSize: 15,
                fontWeight: "700",
              }}
            >
              {editing ? "Update" : "Save"}
            </Text>
          )}
        </Pressable>
      </View>
      {!!error && (
        <Notice
          text={error}
          error
          retry={
            error.startsWith("Couldn’t save")
              ? () => save(Date.now())
              : undefined
          }
        />
      )}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 10,
            paddingBottom: 80,
            gap: 16,
          }}
        >
          {intro && <Welcome resumed={start.resumed} />}
          {face && (
            <Animated.View
              entering={FadeIn}
              exiting={FadeOut}
              style={{ alignSelf: "flex-start" }}
            >
              <TrailMascot
                size={36}
                expression={face ?? "happy"}
                gazeTarget={{ x: 0.5, y: 1 }}
              />
            </Animated.View>
          )}
          <Animated.View layout={LinearTransition.duration(210)}>
            <JournalMedia
              photos={m.photos}
              update={(photos) => patch({ photos })}
              pick={pick}
            />
          </Animated.View>
          {!!hint.date && hint.date !== m.date && (
            <B
              on={() => {
                setDate(hint.date!);
                suggest({ ...hint, date: undefined });
              }}
            >
              Use photo date · {formatDate(hint.date, true)}
            </B>
          )}
          {!!hint.coords && (
            <B
              on={() =>
                feedback(
                  "Use this photo’s location?",
                  "This replaces the current pin. Name it before saving.",
                  [
                    { text: "Cancel" },
                    {
                      text: "Use location",
                      onPress: () => {
                        pin({ ...manual(), ...hint.coords });
                        suggest({ ...hint, coords: undefined });
                        show("place");
                      },
                    },
                  ],
                )
              }
            >
              Use photo location
            </B>
          )}
          <View style={{ gap: 5 }}>
            <TextInput
              accessibilityLabel="Memory title"
              multiline
              scrollEnabled={false}
              placeholder="Give this moment a title"
              placeholderTextColor={t.sub}
              value={m.title}
              onChangeText={(title) => {
                if (!m.title) react("listening");
                patch({ title });
              }}
              style={{
                padding: 0,
                fontSize: 25,
                fontWeight: "600",
                letterSpacing: -0.5,
                minHeight: 42,
                color: t.ink,
              }}
            />
            <TextInput
              accessibilityLabel="Memory story"
              multiline
              scrollEnabled={false}
              textAlignVertical="top"
              placeholder="What would you like to remember?"
              placeholderTextColor={t.sub}
              value={m.notes}
              onChangeText={(notes) => {
                react(undefined);
                patch({ notes });
              }}
              style={{
                padding: 0,
                fontSize: 17,
                lineHeight: 26,
                minHeight: 100,
                color: t.ink,
              }}
            />
          </View>
          <View style={{ height: 1, backgroundColor: t.line }} />
          <DatePicker yesterday label="Date" value={m.date} set={setDate} />
          {(m.category === "Travel" || !!m.end) && !!m.date && (
            <DatePicker
              label="Through"
              min={m.date}
              value={m.end}
              set={(end) =>
                end && end < m.date
                  ? warn("Choose an end date on or after the start.")
                  : patch({ end })
              }
            />
          )}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Action
                icon={MapPin}
                label={p?.name || "Add location"}
                detail={p?.city || p?.address}
                on={() => show("place")}
              />
            </View>
            {p && (
              <IconButton icon={X} label="Remove location" on={() => pin()} />
            )}
          </View>
          {p && !marks[p.id]?.flags.includes("Visited") && (
            <B active={!!visited} on={() => update({ visited: !visited })}>
              Mark this place as visited too
            </B>
          )}
          <Action
            icon={Layers}
            label={full ? "Fewer details" : "Add details"}
            detail={[
              m.category,
              m.details.Mood,
              m.companions,
              favorite ? "Favorite" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
            on={() => expand(!full)}
          />
          {full && (
            <Animated.View entering={FadeIn} style={{ gap: 12 }}>
              <Action
                icon={Tag}
                label={m.category || "Choose category"}
                on={() => show("category")}
              />
              {fields.map((k) => (
                <Field
                  key={k}
                  label={k}
                  value={m.details[k] || ""}
                  set={(v) => detail(k, v)}
                />
              ))}
              <Field
                label="People"
                value={m.companions}
                set={(companions) => patch({ companions })}
              />
              <T>Mood</T>
              <Row>
                {["Calm", "Happy", "Excited", "Reflective", "Sad"].map((x) => (
                  <B
                    key={x}
                    active={m.details.Mood === x}
                    on={() => {
                      detail("Mood", m.details.Mood === x ? "" : x);
                      react(
                        x === "Happy"
                          ? "happy"
                          : x === "Excited"
                            ? "excited"
                            : "listening",
                      );
                    }}
                  >
                    {x}
                  </B>
                ))}
              </Row>
              <T>Rating</T>
              <Row>
                {["1", "2", "3", "4", "5"].map((x) => (
                  <B
                    key={x}
                    active={m.rating === x}
                    on={() => patch({ rating: m.rating === x ? "" : x })}
                  >
                    {x}
                  </B>
                ))}
              </Row>
              <Action
                icon={Heart}
                label={favorite ? "Remove from favorites" : "Favorite memory"}
                on={() => update({ favorite: !favorite })}
              />
              {!!collections.length && (
                <>
                  <T>Collections</T>
                  <Row>
                    {collections.map((c) => (
                      <B
                        key={c.id}
                        active={m.albums.includes(c.id)}
                        on={() => patch({ albums: toggle(m.albums, c.id) })}
                      >
                        {c.name}
                      </B>
                    ))}
                  </Row>
                </>
              )}
            </Animated.View>
          )}
          <Action
            icon={Ticket}
            label="Add keepsake"
            detail="Private · stored on this device"
            on={() => show("keepsake")}
          />
          {items.map((item) => (
            <View
              key={item.id}
              style={{
                gap: 10,
                padding: 12,
                backgroundColor: t.bg,
                borderRadius: 12,
                boxShadow: "0 3px 9px #10192512",
              }}
            >
              <Pressable
                onPress={() => view(keepsakeFile(item.id).uri)}
                accessibilityRole="button"
                accessibilityLabel="View keepsake"
              >
                <Image
                  source={keepsakeFile(item.id).uri}
                  style={{ height: 170, borderRadius: 6 }}
                  contentFit="contain"
                />
              </Pressable>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Caption"
                    value={item.caption}
                    set={(caption) =>
                      update({
                        items: items.map((x) =>
                          x.id === item.id ? { ...x, caption } : x,
                        ),
                      })
                    }
                  />
                </View>
                <IconButton
                  label="Remove keepsake"
                  icon={Trash2}
                  on={() =>
                    update({ items: items.filter((x) => x.id !== item.id) })
                  }
                />
              </View>
            </View>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
      {sheet === "place" && (
        <Sheet title="Location" close={() => show("")}>
          <Action
            label="Use current location"
            icon={MapPin}
            on={async () => {
              show("");
              const c = await locate();
              if (c) pin({ ...manual(), lon: c[0], lat: c[1] });
              show("place");
            }}
          />
          <LocationPicker p={p} places={locations} pin={pin} />
          <B active on={() => show("")}>
            Done
          </B>
        </Sheet>
      )}
      {sheet === "category" && (
        <Sheet title="Category" close={() => show("")}>
          <Row>
            {options.map((c) => (
              <B
                key={c}
                active={m.category === c}
                on={() => {
                  patch({ category: c });
                  show("");
                }}
              >
                {c}
              </B>
            ))}
          </Row>
          <Field
            label="Custom category"
            value={m.category}
            set={(category) => patch({ category })}
          />
          <B active on={() => show("")}>
            Done
          </B>
        </Sheet>
      )}
      {sheet === "keepsake" && (
        <Sheet title="Add keepsake" close={() => show("")}>
          <Action icon={Camera} label="Camera" on={() => pick(true, true)} />
          <Action icon={Images} label="Gallery" on={() => pick(false, true)} />
        </Sheet>
      )}
      {!!preview && <Viewer uri={preview} close={() => view("")} />}
      {saved && (
        <Animated.View
          entering={FadeIn.duration(120)}
          style={{
            position: "absolute",
            inset: 0,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: t.bg,
            gap: 12,
          }}
        >
          <TrailMascot size={76} expression="happy" />
          <T size={20}>{editing ? "Memory updated" : "Memory saved"}</T>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}
