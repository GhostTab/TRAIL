import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  Search,
  X,
  MapPin,
  Bookmark,
  History,
  Compass,
  LocateFixed,
} from "lucide-react-native";
import { T, useT } from "./ui";
import { Action, IconButton, Notice } from "./kit";
import { Credit, resolvePoint } from "./maps";
import { geo, latest, type Coord } from "./provider";
import { searchIndex } from "./libraryModel";
import { Preview } from "./MapPreview";
import { surface } from "./MapControls";
import type { Point, repository, Archive, Memory } from "./store";
export function MapSearch({
  data,
  places,
  repo,
  origin,
  close,
  pick,
  open,
  title,
  nearby,
  categories,
}: {
  data: Pick<Archive, "places" | "memories" | "collections">;
  places: Point[];
  repo: ReturnType<typeof repository>;
  origin?: Coord;
  close: () => void;
  pick: (p: Point) => void;
  open: (id: string) => void;
  title: (m: Memory) => string;
  nearby: () => void;
  categories: () => void;
}) {
  const t = useT(),
    [q, set] = useState(""),
    [client] = useState(() => latest(geo())),
    [results, show] = useState<Point[]>([]),
    [message, say] = useState("");
  const [recent] = useState<string[]>(() =>
    JSON.parse(repo.get("map.recent") || "[]"),
  );
  const index = useMemo(() => searchIndex(data), [data]);
  useEffect(() => () => client.cancel(), [client]);
  function change(text: string, full = false) {
    set(text);
    client.cancel();
    show([]);
    say("");
    if (text.trim().length < 3) return;
    say("Searching…");
    client.run(
      { mode: full ? "full" : "search", text, center: origin },
      (rows, msg) => {
        show(rows.map((r) => resolvePoint(r, places)));
        say(msg);
      },
    );
  }
  function remember() {
    if (q.trim())
      repo.set(
        "map.recent",
        JSON.stringify(
          [q.trim(), ...recent.filter((x) => x !== q.trim())].slice(0, 5),
        ),
      );
    close();
  }
  const term = q.trim().toLowerCase(),
    matches = data.memories
      .filter((m) => index.get(m.id)?.text.includes(term))
      .slice(0, 15);
  const local = places
    .filter((p) =>
      [p.name, p.city, p.address, p.category]
        .join(" ")
        .toLowerCase()
        .includes(term),
    )
    .slice(0, 15);
  const row = (p: Point) => (
    <Action
      key={p.id}
      label={p.name}
      detail={p.address || p.city}
      icon={p.saved ? Bookmark : MapPin}
      on={() => {
        remember();
        pick(p);
      }}
    />
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ maxHeight: "100%" }}
    >
      <Animated.View
        entering={FadeInDown.duration(180)}
        style={{
          ...surface,
          backgroundColor: t.paper.slice(0, 7),
          paddingHorizontal: 14,
          maxHeight: "100%",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Search color={t.sub} size={18} />
          <TextInput
            autoFocus
            placeholder="Search places or memories"
            placeholderTextColor={t.sub}
            value={q}
            style={{ flex: 1, color: t.ink, fontSize: 16, minHeight: 48 }}
            onChangeText={change}
            returnKeyType="search"
            onSubmitEditing={() => change(q, true)}
          />
          <IconButton icon={X} label="Dismiss search" on={close} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 16, gap: 5 }}
        >
          {!term && (
            <>
              <Action icon={LocateFixed} label="Nearby memories" on={nearby} />
              <Action
                icon={Compass}
                label="Explore nearby categories"
                on={categories}
              />
              {!!recent.length && <T>Recent searches</T>}
              {recent.map((x) => (
                <Action key={x} icon={History} label={x} on={() => change(x)} />
              ))}
            </>
          )}
          {!!term && !!matches.length && (
            <>
              <T>Memories</T>
              {matches.map((memory) => (
                <Preview
                  key={memory.id}
                  memory={memory}
                  title={title(memory)}
                  place={places.find((p) => p.id === memory.place)}
                  on={() => {
                    remember();
                    open(memory.id);
                  }}
                />
              ))}
            </>
          )}
          {!!local.length && (
            <>
              <T>Your places</T>
              {local.map(row)}
            </>
          )}
          {!!message && (
            <Notice text={message} busy={message === "Searching…"} />
          )}
          {!!results.length && (
            <>
              <T>Places</T>
              {results.map(row)}
              <Credit />
            </>
          )}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
