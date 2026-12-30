import React, { useState } from "react";
import { View, Text, FlatList, Pressable } from "react-native";
import {
  ArrowUp,
  ArrowDown,
  Images,
  Plus,
  PenLine,
  Trash2,
  Layers,
  Settings2,
} from "lucide-react-native";
import { useT, Field, B } from "./ui";
import { Sheet, Action, IconButton, feedback, Notice } from "./kit";
import { randomUUID } from "expo-crypto";
import { GlassButton } from "./GlassButton";
import type { Memory, repository } from "./store";
import type { Album } from "./libraryModel";
import { Message, Thumb, row, tick } from "./LibraryVisuals";
export function Collections({
  offset,
  scroll,
  albums,
  items,
  pick,
  repo,
  refresh,
  order,
  archived,
  q,
  filtered,
}: {
  offset: number;
  scroll: (offset: number) => void;
  albums: Album[];
  items: Memory[];
  pick: (id: string) => void;
  repo: ReturnType<typeof repository>;
  refresh: () => void;
  order: (a: string[]) => void;
  archived: boolean;
  q: string;
  filtered: boolean;
}) {
  const [initial] = useState(offset);
  const list = React.useRef<FlatList<Album>>(null);
  const pending = React.useRef(initial);
  const t = useT(),
    [id, choose] = useState(""),
    [sheet, show] = useState(""),
    [name, set] = useState(""),
    [error, warn] = useState("");
  const groups = new Map<string, Memory[]>();
  for (const m of items)
    for (const a of m.albums) {
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a)!.push(m);
    }
  const index = albums.findIndex((a) => a.id === id),
    current = albums[index];
  function close() {
    show("");
    warn("");
  }
  function create() {
    choose("");
    set("");
    show("New collection");
  }
  function move(delta: number) {
    const ids = albums.map((a) => a.id);
    ids.splice(index, 1);
    ids.splice(index + delta, 0, id);
    order(ids);
    tick();
    close();
  }
  function save() {
    const label = name.trim();
    if (
      !label ||
      albums.some(
        (a) => a.id !== id && a.name.toLowerCase() === label.toLowerCase(),
      )
    )
      return warn("Choose a unique collection name.");
    repo.album({
      id: id || randomUUID(),
      name: label,
      cover: current?.cover || "",
    });
    close();
    refresh();
  }
  return (
    <>
      <FlatList
        ref={list}
        onContentSizeChange={(_, h) => {
          if (pending.current > 0 && h >= pending.current) {
            list.current?.scrollToOffset({
              offset: pending.current,
              animated: false,
            });
            pending.current = 0;
          }
        }}
        contentOffset={{ x: 0, y: initial }}
        onScroll={(e) => scroll(Math.max(0, e.nativeEvent.contentOffset.y))}
        scrollEventThrottle={16}
        numColumns={2}
        keyboardShouldPersistTaps="handled"
        data={albums.filter(
          (a) =>
            groups.has(a.id) ||
            (!archived &&
              !filtered &&
              a.name.toLowerCase().includes(q.trim().toLowerCase())),
        )}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 150 }}
        ListHeaderComponent={
          albums.length && !archived ? (
            <Action label="New collection" icon={Plus} on={create} />
          ) : undefined
        }
        ListEmptyComponent={
          <View style={{ padding: 14 }}>
            <Message
              text={
                albums.length || archived
                  ? "No collections match here."
                  : "Let's put some memories together."
              }
              mood={albums.length ? "confused" : "happy"}
            />
            {!albums.length && !archived && (
              <GlassButton dark={t.dark} label="New collection" on={create} />
            )}
          </View>
        }
        renderItem={({ item: a }) => {
          const list = groups.get(a.id) || [],
            cover =
              list.find((m) => m.id === a.cover && m.photos.length) ||
              list.find((m) => m.photos.length);
          return (
            <View style={{ width: "50%", padding: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={a.name}
                onPress={() => pick(a.id)}
              >
                <View style={{ aspectRatio: 1.25, marginTop: 8 }}>
                  <View
                    style={{
                      position: "absolute",
                      inset: 3,
                      top: -4,
                      backgroundColor: t.line,
                      borderRadius: 5,
                      transform: [{ rotate: "-4deg" }],
                    }}
                  />
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: t.wash,
                      borderRadius: 5,
                      boxShadow: "0 3px 9px #172e551a",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {cover ? (
                      <Thumb id={cover.photos[0]} />
                    ) : (
                      <Layers size={26} color={t.link} />
                    )}
                  </View>
                </View>
              </Pressable>
              <View style={row}>
                <Pressable
                  accessibilityRole="button"
                  style={{ flex: 1, paddingVertical: 9 }}
                  onPress={() => pick(a.id)}
                >
                  <Text
                    style={{ fontWeight: "600", color: t.ink }}
                    numberOfLines={2}
                  >
                    {a.name}
                  </Text>
                  <Text style={{ color: t.sub, fontSize: 12 }}>
                    {list.length} {list.length === 1 ? "memory" : "memories"}
                  </Text>
                </Pressable>
                {!archived && (
                  <IconButton
                    label={"Manage " + a.name}
                    icon={Settings2}
                    on={() => {
                      choose(a.id);
                      set(a.name);
                      show("Manage");
                    }}
                  />
                )}
              </View>
            </View>
          );
        }}
      />
      {!!sheet && (
        <Sheet
          title={sheet === "Manage" ? current?.name || sheet : sheet}
          close={close}
        >
          {sheet === "Manage" && current ? (
            <>
              <Action
                label="Rename"
                icon={PenLine}
                on={() => show("Rename collection")}
              />
              <Action
                label="Change cover"
                icon={Images}
                on={() => show("Choose cover")}
              />
              <Action
                label="Add memories"
                detail="Hold a memory in Gallery, then choose Add to collection."
                icon={Plus}
                on={() => {
                  close();
                  pick("");
                }}
              />
              {index > 0 && (
                <Action
                  label="Move earlier"
                  icon={ArrowUp}
                  on={() => move(-1)}
                />
              )}
              {index < albums.length - 1 && (
                <Action
                  label="Move later"
                  icon={ArrowDown}
                  on={() => move(1)}
                />
              )}
              <Action
                label="Delete collection"
                danger
                icon={Trash2}
                on={() => {
                  close();
                  feedback(
                    "Delete collection?",
                    "Your memories will stay in your library.",
                    [
                      { text: "Cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () => {
                          repo.drop(id);
                          refresh();
                        },
                      },
                    ],
                  );
                }}
              />
            </>
          ) : sheet === "Choose cover" && current ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {!(groups.get(id) || []).some((m) => m.photos.length) && (
                <Text style={{ color: t.sub }}>
                  Add a memory with a photo first.
                </Text>
              )}
              {groups
                .get(id)
                ?.filter((m) => m.photos.length)
                .map((m) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={m.title || m.category}
                    key={m.id}
                    onPress={() => {
                      repo.album({ ...current, cover: m.id });
                      refresh();
                      close();
                    }}
                    style={{ width: "31%", aspectRatio: 1, margin: 2 }}
                  >
                    <Thumb id={m.photos[0]} />
                  </Pressable>
                ))}
            </View>
          ) : (
            <>
              {!id && <Message text="What should we call it?" mood="excited" />}
              <Field label="Collection name" value={name} set={set} />
              {!!error && <Notice text={error} error />}
              <B active on={save}>
                Save
              </B>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
