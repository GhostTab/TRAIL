import React, { useMemo, useState, useEffect } from "react";
import {
  BackHandler,
  View,
  Text,
  ScrollView,
  Pressable,
  FlatList,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path, Circle } from "react-native-svg";
import {
  ArrowLeft,
  Pencil,
  Settings2,
  ChevronRight,
  UserRound,
  ArrowUpRight,
  CalendarDays,
} from "lucide-react-native";
import { useT, Field, B } from "./ui";
import { Sheet, Action, IconButton } from "./kit";
import { GlassButton } from "./GlassButton";
import { Settings } from "./portable";
import { readable } from "./calendar";
import { localDay } from "./trailStops";
import { Journey, PreviewList, previews } from "./ProfileJourney";
import { Recap } from "./ProfileRecap";
import {
  T,
  Picture,
  Talk,
  Tap,
  Moment,
  Overview,
  row,
  type Repo,
} from "./ProfileParts";
import {
  eligible,
  summarize,
  anytime,
  count,
  type Summary,
} from "./profileStats";

function TrailLine({ s }: { s: Summary }) {
  const t = useT();
  const groups =
    s.months.size > 1 ? s.months : s.days.size > 1 ? s.days : s.years;
  const values = Array.from(groups.values())
    .slice(-12)
    .map((v) => v.length);
  const max = Math.max(1, ...values);
  const points = values.map((n, i) => ({
    x: 8 + (284 * i) / Math.max(1, values.length - 1),
    y: 49 - (40 * n) / max,
  }));
  if (points.length < 2) return null;
  const path = points
    .map(({ x, y }, i) => {
      if (!i) return "M" + x + " " + y;
      const last = points[i - 1],
        mid = (last.x + x) / 2;
      return "C" + mid + " " + last.y + " " + mid + " " + y + " " + x + " " + y;
    })
    .join(" ");
  return (
    <View
      accessible
      accessibilityLabel={
        "Memories by " +
        (groups === s.days ? "day" : groups === s.months ? "month" : "year") +
        ": " +
        values.join(", ")
      }
    >
      <Svg
        width="100%"
        height={54}
        viewBox="0 0 300 54"
        preserveAspectRatio="none"
      >
        <Path d={path} fill="none" stroke={t.link} strokeWidth={2.2} />
        {points.map((p) => (
          <Circle
            key={p.x}
            cx={p.x}
            cy={p.y}
            r={3.5}
            fill={t.link}
            stroke={t.bg}
            strokeWidth={1.3}
          />
        ))}
      </Svg>
    </View>
  );
}
type Props = {
  repo: Repo;
  data: ReturnType<Repo["read"]>;
  name: string;
  mode: string;
  refresh: () => void;
  open: (id: string) => void;
  add: () => void;
  replay: () => void;
};
export function Profile({
  repo,
  data,
  name,
  mode,
  refresh,
  open,
  add,
  replay,
}: Props) {
  const t = useT();
  const ctx = useMemo(
    () => ({
      repo,
      places: new Map(data.places.map((p) => [p.id, p])),
      likes: new Set<string>(JSON.parse(repo.get("library.likes") || "[]")),
    }),
    [repo, data],
  );
  const s = useMemo(
    () =>
      summarize(
        eligible(
          data.memories,
          new Set(JSON.parse(repo.get("library.archive") || "[]")),
        ),
        ctx.places,
        ctx.likes,
      ),
    [data, repo, ctx],
  );
  const [modal, show] = useState(""),
    [period, setPeriod] = useState(anytime),
    [story, play] = useState(""),
    [stat, view] = useState(-1);
  const [draft, rename] = useState(name),
    [choice, choose] = useState(""),
    [mood, welcome] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => welcome(false), 1400);
    return () => clearTimeout(id);
  }, []);
  const photos = useMemo(() => s.items.flatMap((m) => m.photos), [s]);
  const saved = repo.get("profile.photo"),
    avatar = photos.includes(saved) ? saved : "";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((v) => Array.from(v)[0])
    .join("")
    .toUpperCase();
  const years = [...s.years.keys()].reverse(),
    months = [...s.months.keys()].reverse();
  const insight =
    s.insights[Number(localDay().slice(-2)) % Math.max(1, s.insights.length)];
  const covers = useMemo(
    () =>
      s.items
        .filter((m) => m.photos.length)
        .slice(-3)
        .reverse(),
    [s],
  );
  const [where, think] = useState(false);
  const close = () => show("");
  const empty = !s.items.length;
  const line = empty
    ? "Your journey is just beginning."
    : s.first
      ? "Your earliest memory is from " + readable(s.first.date) + "."
      : "You've saved " + count(s.items.length) + ".";
  function edit() {
    rename(name);
    choose(avatar);
    show("edit");
  }
  const settingsOpen = modal === "settings";
  useEffect(() => {
    if (!settingsOpen) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      show("");
      return true;
    });
    return () => listener.remove();
  }, [settingsOpen]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        style={{ display: settingsOpen ? "none" : "flex" }}
        onScroll={(e) => think(e.nativeEvent.contentOffset.y > 245)}
        scrollEventThrottle={80}
        contentContainerStyle={{ paddingBottom: 135, gap: 22 }}
      >
        <LinearGradient
          colors={t.dark ? ["#12223e", t.bg] : ["#dceeff", t.bg]}
          style={{ paddingHorizontal: 19, paddingTop: 18, gap: 16 }}
        >
          <View style={row}>
            <View
              style={{
                width: 70,
                height: 70,
                borderRadius: 35,
                overflow: "hidden",
                backgroundColor: t.paper,
                alignItems: "center",
                justifyContent: "center",
                borderColor: "#ffffff77",
                borderWidth: 2,
              }}
            >
              {avatar ? (
                <Picture id={avatar} />
              ) : initials ? (
                <Text
                  style={{ fontSize: 24, fontWeight: "600", color: t.link }}
                >
                  {initials}
                </Text>
              ) : (
                <UserRound size={28} color={t.link} />
              )}
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  fontSize: 21,
                  fontWeight: "600",
                  letterSpacing: -0.55,
                  color: t.ink,
                }}
              >
                {name || "You"}
              </Text>
              {s.first && <T small>First memory · {readable(s.first.date)}</T>}
            </View>
            <Tap glass label="Settings" on={() => show("settings")}>
              <Settings2 size={19} color={t.link} />
            </Tap>
          </View>
          <View style={row}>
            <Tap glass label="Edit profile" on={edit}>
              <View style={row}>
                <Pencil size={15} color={t.link} />
                <T>Edit profile</T>
              </View>
            </Tap>
          </View>
          {!empty && <Overview s={s} on={view} />}
        </LinearGradient>
        <View style={{ paddingHorizontal: 18, gap: 22 }}>
          <Tap
            label={empty ? "Add a memory" : "Explore Your Journey"}
            on={() => (empty ? add() : show("journey"))}
          >
            <LinearGradient
              colors={t.dark ? ["#1d3458", "#182333"] : ["#e4f3ff", "#d7e5ff"]}
              style={{ padding: 17, gap: 12, borderRadius: 24 }}
            >
              <View style={row}>
                <View style={{ flex: 1 }}>
                  <T heading>Your Journey</T>
                </View>
                <ArrowUpRight color={t.link} size={21} />
              </View>
              {!modal && !story && stat < 0 ? (
                <Talk
                  text={line}
                  mood={mood ? "happy" : where ? "thinking" : "curious"}
                />
              ) : (
                <View style={{ height: 64 }} />
              )}
              <TrailLine s={s} />
              <View style={row}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ color: t.link, fontSize: 14, fontWeight: "600" }}
                  >
                    {empty ? "Add a memory" : "Explore insights"} ›
                  </Text>
                </View>
                {covers.map((m, i) => (
                  <View
                    key={m.id}
                    style={{
                      width: 39,
                      height: 43,
                      borderRadius: 7,
                      overflow: "hidden",
                      marginLeft: i ? -17 : 0,
                      borderWidth: 1.5,
                      borderColor: t.paper,
                      transform: [{ rotate: (i - 1) * 5 + "deg" }],
                    }}
                  >
                    <Picture id={m.photos[0]} />
                  </View>
                ))}
              </View>
            </LinearGradient>
          </Tap>
          {!!insight && (
            <View style={{ gap: 5 }}>
              <T heading>Personal highlights</T>
              <T>{insight}</T>
            </View>
          )}
          {s.first && (
            <View style={{ gap: 8 }}>
              <T heading>Where it began</T>
              <T small>The earliest dated memory on your trail.</T>
              <Moment
                m={s.first}
                places={ctx.places}
                on={() => open(s.first!.id)}
              />
            </View>
          )}
          {!!years.length && (
            <View style={{ gap: 6 }}>
              <T heading>Recaps</T>
              {[months[0], years[0]].filter(Boolean).map((k) => (
                <Action
                  key={k}
                  icon={CalendarDays}
                  label={
                    k.length === 4
                      ? "Your " + k + " in moments"
                      : "Your " + readable(k)
                  }
                  on={() => play(k)}
                />
              ))}
              {(years.length > 1 || months.length > 1) && (
                <Action
                  label="Browse all recaps"
                  icon={ChevronRight}
                  on={() => show("recaps")}
                />
              )}
            </View>
          )}
        </View>
      </ScrollView>
      {settingsOpen && (
        <View style={{ flex: 1 }}>
          <View style={{ ...row, paddingHorizontal: 10, minHeight: 54 }}>
            <IconButton icon={ArrowLeft} label="Back to profile" on={close} />
            <T heading>Settings</T>
          </View>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 18,
              paddingTop: 12,
              paddingBottom: 135,
              gap: 14,
            }}
          >
            <Settings {...{ repo, refresh, mode, replay }} />
          </ScrollView>
        </View>
      )}
      {modal === "edit" && (
        <Sheet title="Edit profile" close={close}>
          <Field label="Display name" value={draft} set={rename} />
          {!!photos.length && (
            <>
              <T>Choose a memory photo</T>
              <FlatList
                horizontal
                data={photos}
                keyExtractor={(id, i) => id + i}
                contentContainerStyle={{ gap: 8 }}
                renderItem={({ item, index }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={"Photo " + (index + 1)}
                    accessibilityState={{ selected: choice === item }}
                    onPress={() => choose(item)}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      overflow: "hidden",
                      borderWidth: choice === item ? 3 : 0,
                      borderColor: t.accent,
                    }}
                  >
                    <Picture id={item} />
                  </Pressable>
                )}
              />
              {!!choice && <B on={() => choose("")}>Use initials</B>}
            </>
          )}
          <GlassButton
            dark={t.dark}
            label="Save profile"
            disabled={!draft.trim()}
            on={() => {
              repo.set("name", draft.trim());
              repo.set("profile.photo", choice);
              refresh();
              close();
            }}
          />
        </Sheet>
      )}
      {modal === "journey" && (
        <Journey
          ctx={ctx}
          all={s}
          period={period}
          setPeriod={setPeriod}
          close={close}
        />
      )}
      {stat >= 0 && (
        <PreviewList
          ctx={ctx}
          value={previews(s, stat)}
          close={() => view(-1)}
        />
      )}
      {modal === "recaps" && (
        <Sheet title="Recaps" close={close}>
          {[...years, ...months].map((k) => (
            <Action
              key={k}
              label={readable(k)}
              icon={CalendarDays}
              on={() => {
                close();
                play(k);
              }}
            />
          ))}
        </Sheet>
      )}
      {!!story && (
        <Recap ctx={ctx} all={s} period={story} close={() => play("")} />
      )}
    </SafeAreaView>
  );
}
