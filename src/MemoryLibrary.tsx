import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Share,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  FadeInDown,
  LinearTransition,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  Heart,
  SlidersHorizontal,
  List,
  Grid2X2,
  Search,
  Ellipsis,
  Layers,
  Share2,
  Trash2,
  PenLine,
  X,
  Plus,
  Images,
  FolderMinus,
} from "lucide-react-native";
import { Action, Sheet, IconButton, feedback, toast } from "./kit";
import { B, Row, Field, useT, T } from "./ui";
import { GlassButton } from "./GlassButton";
import { TrailMascot } from "./TrailMascot";
import { DateRangePicker, formatDate } from "./DatePicker";
import { pad } from "./calendar";
import { all, filtered, type Filters } from "./Library";
import { Gallery } from "./LibraryGallery";
import { Calendar } from "./LibraryCalendar";
import { Collections } from "./LibraryCollections";
import { Tabs, Glass, row, Message, tick } from "./LibraryVisuals";
import {
  defaults,
  changeFlags,
  searchIndex,
  matches,
  membership,
} from "./libraryModel";
import type { Memory, repository } from "./store";
import { randomUUID } from "expo-crypto";

import type { createLibrarySession } from "./libraryHistory";
type Repo = ReturnType<typeof repository>;

type Props = {
  detailVisible: boolean;
  backRef: React.Ref<() => boolean>;
  repo: Repo;
  session: ReturnType<typeof createLibrarySession>;
  data: ReturnType<Repo["read"]>;
  open: (id: string) => void;
  editMemory: (m: Memory) => void;
  add: (date?: string) => void;
  title: (m: Memory) => string;
  refresh: () => void;
  filters: Filters;
  apply: (v: Filters) => void;
  old: boolean;
  sort: (v: boolean) => void;
};
export function Library({
  detailVisible,
  repo,
  session: history,
  backRef,
  data,
  open,
  editMemory,
  add,
  title,
  refresh,
  filters,
  apply,
  old,
  sort,
}: Props) {
  const { state: session, save } = history;
  const t = useT(),
    now = new Date();
  const [mode, setMode] = useState(session.mode ?? 0),
    [month, setMonth] = useState(
      session.month || now.getFullYear() + "-" + pad(now.getMonth() + 1),
    );
  const [q, query] = useState(session.q || ""),
    [searching, search] = useState(session.searching ?? !!session.q),
    [cursor, track] = useState(0),
    [extra, change] = useState(session.extra || defaults);
  const [archived, archive] = useState(!!session.archived),
    [media, individual] = useState(!!session.media),
    [cols, setCols] = useState(
      () =>
        session.cols ||
        ([1, 2, 3, 4].includes(Number(repo.get("gallery.columns")))
          ? Number(repo.get("gallery.columns"))
          : 2),
    );
  function density(n: number) {
    setCols(n);
    repo.set("gallery.columns", String(n));
  }
  const locations = useMemo(
    () =>
      new Map(data.places.map((p) => [p.id, p.name.trim() || p.city.trim()])),
    [data.places],
  );
  const [sheet, show] = useState(""),
    [selected, choose] = useState(new Set<string>()),
    [name, rename] = useState(""),
    [restored, celebrate] = useState(false);
  const [likes, like] = useState(
    () => new Set<string>(JSON.parse(repo.get("library.likes") || "[]")),
  );
  const [hidden, hide] = useState(
    () => new Set<string>(JSON.parse(repo.get("library.archive") || "[]")),
  );
  const [order, arrange] = useState<string[]>(() =>
    JSON.parse(repo.get("library.order") || "[]"),
  );
  const [draft, setDraft] = useState({ ...extra, ...filters, old });
  const albums = useMemo(() => {
    const ranks = new Map(order.map((id, i) => [id, i]));
    return [...data.collections].sort(
      (a, b) => (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity),
    );
  }, [order, data.collections]);
  const base = useMemo(
    () => data.memories.filter((m) => hidden.has(m.id) === archived),
    [data.memories, hidden, archived],
  );
  const index = useMemo(() => searchIndex(data), [data]);
  const items = useMemo(() => {
    const result = base.filter(
      (m) => filtered(m, filters) && matches(m, index, q, extra, likes),
    );
    return result.sort((a, b) =>
      old ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
    );
  }, [base, filters, q, extra, index, likes, old]);
  const visible = useMemo(
    () => (media ? items.filter((m) => m.photos.length) : items),
    [items, media],
  );
  const chosen = visible.filter((m) => selected.has(m.id)),
    liked = chosen.every((m) => likes.has(m.id));
  const chips = Object.entries({ ...filters, ...extra }).filter(([, v]) => v);
  const collapsed = useSharedValue(0),
    header = useAnimatedStyle(() => ({
      height: 52 * (1 - collapsed.get()),
      opacity: 1 - collapsed.get(),
    }));
  const previous = useRef(session.offset);
  function scroll(y: number) {
    save({ offset: y });
    if (
      !searching &&
      !selected.size &&
      (y < 8 || Math.abs(y - previous.current) > 12)
    ) {
      collapsed.set(
        withTiming(y > 65 && y > previous.current ? 1 : 0, { duration: 180 }),
      );
      previous.current = y;
    }
  }
  useEffect(() => {
    save({ mode, month, q, extra, archived, media, cols, searching });
  }, [mode, month, q, extra, archived, media, cols, searching, save]);
  useEffect(() => {
    if (restored) {
      const id = setTimeout(() => celebrate(false), 1800);
      return () => clearTimeout(id);
    }
  }, [restored]);
  const [saved, remember] = useState(
    session.q ? (session.beforeSearch ?? 0) : session.offset,
  );
  function close() {
    show("");
  }
  function reset() {
    apply(all);
    change(defaults);
    query("");
    individual(false);
    search(false);
    remember(0);
    save({ offset: 0 });
  }
  function select(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    choose(next);
    collapsed.set(withTiming(0));
  }
  function done() {
    choose(new Set());
    close();
    tick();
  }
  function update(
    kind: "likes" | "archive",
    set: Set<string>,
    remove: boolean,
  ) {
    const next = changeFlags(set, chosen, remove);
    repo.set("library." + kind, JSON.stringify([...next]));
    if (kind === "likes") like(next);
    else {
      hide(next);
      celebrate(remove);
    }
    done();
  }
  function confirmDelete() {
    feedback(
      "Delete " + chosen.length + " permanently?",
      "These memories and their photos will be removed. This cannot be undone.",
      [
        { text: "Cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            for (const m of chosen) repo.remove(m.id);
            refresh();
            done();
          },
        },
      ],
    );
  }
  function join(id: string, remove = false) {
    for (const m of chosen)
      repo.setMemberships(m.id, membership(m, id, !remove));
    refresh();
    done();
    toast("Collections updated");
  }

  function back() {
    if (sheet) {
      close();
      return true;
    }
    if (selected.size) {
      done();
      return true;
    }
    const entry = history.popCollection();
    if (!entry && !filters.album) return false;
    const prior = entry?.session;
    apply(entry?.filters ?? all);
    sort(entry?.old ?? old);
    query(prior?.q ?? "");
    search(!!prior?.searching);
    change(prior?.extra ?? defaults);
    archive(!!prior?.archived);
    individual(!!prior?.media);
    if (prior?.cols && prior.cols !== cols) density(prior.cols);
    remember(prior?.beforeSearch ?? prior?.offset ?? 0);
    setMode(prior?.mode ?? 2);
    collapsed.set(0);
    return true;
  }
  React.useImperativeHandle(backRef, () => back);
  function switchTo(n: number) {
    if (n === 2 && history.nested) {
      back();
      return;
    }

    setMode(n);
    collapsed.set(withTiming(0));
    done();
  }
  const empty = (
    <View style={{ paddingHorizontal: 26, paddingTop: 36, gap: 14 }}>
      <Message
        mood={q || chips.length ? "confused" : "happy"}
        text={
          q || chips.length
            ? "No matches. Try a different place or date."
            : archived
              ? "No archived memories yet."
              : media
                ? "No photos here yet."
                : "Nothing here just yet. Let's give you something to look back on."
        }
      />
      {q || chips.length || media ? (
        <GlassButton dark={t.dark} label="Clear all" on={reset} />
      ) : (
        !archived && (
          <GlassButton dark={t.dark} label="Add a memory" on={() => add()} />
        )
      )}
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View style={{ paddingHorizontal: 14, paddingBottom: 6 }}>
          <Animated.View style={[header, { overflow: "hidden" }]}>
            <View style={{ ...row, height: 52, gap: 0 }}>
              {selected.size ? (
                <>
                  <Text style={{ color: t.ink, fontWeight: "600", flex: 1 }}>
                    {chosen.length} selected
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    style={{ padding: 12 }}
                    onPress={() => choose(new Set(visible.map((m) => m.id)))}
                  >
                    <Text style={{ color: t.link }}>Select all</Text>
                  </Pressable>
                  <IconButton icon={X} label="Cancel selection" on={done} />
                </>
              ) : (
                <>
                  {(history.nested || !!filters.album) && (
                    <IconButton
                      label="Back to Collections"
                      icon={ArrowLeft}
                      on={back}
                    />
                  )}
                  <View style={{ flex: 1, ...row }}>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={{
                        fontSize: 20,
                        fontWeight: "600",
                        color: t.ink,
                        flexShrink: 1,
                      }}
                    >
                      {archived ? "Archived" : "Memories"}
                    </Text>
                    <Text style={{ color: t.sub, fontSize: 13 }}>
                      {items.length}
                    </Text>
                  </View>
                  {mode === 0 && (
                    <IconButton
                      icon={cols === 1 ? Grid2X2 : List}
                      label={cols === 1 ? "Switch to grid" : "Switch to list"}
                      on={() => {
                        tick();
                        density(cols === 1 ? 2 : 1);
                      }}
                    />
                  )}
                  <IconButton
                    icon={searching ? X : Search}
                    label={searching ? "Close search" : "Search memories"}
                    on={() => {
                      if (!searching) {
                        save({ beforeSearch: session.offset });
                        remember(session.offset);
                      }
                      search(!searching);
                      query("");
                    }}
                  />
                  <IconButton
                    icon={SlidersHorizontal}
                    active={!!chips.length}
                    label="Filter and sort"
                    on={() => {
                      setDraft({ ...extra, ...filters, old });
                      show("Filter and sort");
                    }}
                  />
                  <IconButton
                    icon={Ellipsis}
                    label="Library options"
                    on={() => show("Library")}
                  />
                </>
              )}
            </View>
          </Animated.View>
          {searching && !selected.size && (
            <Animated.View
              entering={FadeInDown.duration(180)}
              style={{ marginBottom: 6 }}
            >
              <Glass>
                <View style={row}>
                  <TrailMascot
                    size={46}
                    expression="listening"
                    isTyping={!!q}
                    gazeTarget={{ x: Math.min(1, 0.25 + cursor / 25), y: 0 }}
                  />
                  <TextInput
                    autoFocus={!session.searching}
                    accessibilityLabel="Search memories"
                    placeholder="Places, people, notes…"
                    placeholderTextColor={t.sub}
                    style={{ flex: 1, color: t.ink, fontSize: 15, height: 46 }}
                    value={q}
                    onChangeText={query}
                    onSelectionChange={(e) =>
                      track(e.nativeEvent.selection.end)
                    }
                  />
                  {!!q && (
                    <IconButton
                      label="Clear search"
                      icon={X}
                      on={() => query("")}
                    />
                  )}
                </View>
              </Glass>
            </Animated.View>
          )}
          {!selected.size && (
            <Animated.View layout={LinearTransition}>
              <Tabs mode={mode} set={switchTo} />
            </Animated.View>
          )}
          {!selected.size && (!!chips.length || media || archived) && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ ...row, paddingTop: 5 }}
            >
              {archived && (
                <B compact active on={() => archive(false)}>
                  Archived ×
                </B>
              )}
              {media && (
                <B compact active on={() => individual(false)}>
                  All media ×
                </B>
              )}
              {chips.map(([k, v]) => (
                <B
                  key={k}
                  compact
                  active
                  on={() => {
                    if (k === "album" && history.nested) back();
                    else if (k in filters) apply({ ...filters, [k]: "" });
                    else
                      change({ ...extra, [k]: k === "favorites" ? false : "" });
                  }}
                >
                  {k === "album"
                    ? albums.find((a) => a.id === v)?.name
                    : k === "favorites"
                      ? "Favorites"
                      : k === "from" || k === "to"
                        ? k + " " + formatDate(String(v), true)
                        : k === "date"
                          ? formatDate(String(v), true)
                          : v}{" "}
                  ×
                </B>
              ))}
              {!!chips.length && (
                <B compact on={reset}>
                  Clear all
                </B>
              )}
            </ScrollView>
          )}
          {restored && <Message mood="happy" text="Back in your gallery!" />}
        </View>
        {mode === 0 ? (
          <Gallery
            key={
              String(!!q) +
              JSON.stringify(filters) +
              JSON.stringify(extra) +
              archived +
              media +
              old
            }
            items={items}
            media={media}
            locations={locations}
            cols={cols}
            density={density}
            offset={q ? (session.q ? session.offset : 0) : saved}
            scroll={scroll}
            open={open}
            selected={selected}
            select={select}
            likes={likes}
            empty={empty}
          />
        ) : mode === 1 ? (
          <Calendar
            detailVisible={detailVisible}
            items={items}
            month={month}
            setMonth={setMonth}
            open={open}
            title={title}
            add={add}
            archived={archived}
          />
        ) : (
          <Collections
            offset={session.collectionOffset || 0}
            scroll={(collectionOffset) => save({ collectionOffset })}
            albums={albums}
            items={items}
            archived={archived}
            filtered={!!chips.length}
            q={q}
            repo={repo}
            refresh={refresh}
            order={(ids) => {
              repo.set("library.order", JSON.stringify(ids));
              arrange(ids);
            }}
            pick={(album) => {
              if (album && !history.pushCollection(filters, old)) return;
              reset();
              apply({ ...all, album });
              switchTo(0);
            }}
          />
        )}
        {!!selected.size && (
          <Animated.View
            entering={FadeInDown.springify()}
            style={{ position: "absolute", bottom: 90, left: 10, right: 10 }}
          >
            <Glass>
              <ScrollView
                horizontal
                contentContainerStyle={{
                  ...row,
                  padding: 4,
                  minWidth: "100%",
                  justifyContent: "space-evenly",
                  gap: 0,
                }}
              >
                {chosen.length === 1 && (
                  <IconButton
                    label="Edit"
                    icon={PenLine}
                    on={() => {
                      done();
                      editMemory(chosen[0]);
                    }}
                  />
                )}
                <IconButton
                  label="Add to collection"
                  icon={Layers}
                  on={() => {
                    rename("");
                    show("Add to collection");
                  }}
                />
                {!!filters.album && (
                  <IconButton
                    label="Remove from collection"
                    icon={FolderMinus}
                    on={() => join(filters.album, true)}
                  />
                )}
                <IconButton
                  label={liked ? "Unfavorite" : "Favorite"}
                  active={liked}
                  icon={Heart}
                  on={() => update("likes", likes, liked)}
                />
                <IconButton
                  label="Share memories"
                  icon={Share2}
                  on={() => {
                    void Share.share({
                      message: chosen
                        .map((m) =>
                          [title(m), m.date, m.notes]
                            .filter(Boolean)
                            .join("\n"),
                        )
                        .join("\n\n"),
                    }).catch(() => toast("Couldn't share", "info"));
                  }}
                />
                <IconButton
                  label={archived ? "Restore" : "Archive"}
                  icon={archived ? ArchiveRestore : Archive}
                  on={() =>
                    archived
                      ? update("archive", hidden, true)
                      : feedback(
                          "Archive selected memories?",
                          "Hide from Memories only. They remain on Home and Map.",
                          [
                            { text: "Cancel" },
                            {
                              text: "Archive",
                              onPress: () => update("archive", hidden, false),
                            },
                          ],
                        )
                  }
                />
                <IconButton
                  label="Delete"
                  danger
                  icon={Trash2}
                  on={confirmDelete}
                />
              </ScrollView>
            </Glass>
          </Animated.View>
        )}
        {!!sheet && (
          <Sheet title={sheet} close={close}>
            {sheet === "Library" ? (
              <>
                <Action
                  label={archived ? "Back to library" : "Archived memories"}
                  icon={Archive}
                  on={() => {
                    reset();
                    archive(!archived);
                    switchTo(0);
                  }}
                />
                <Action
                  label="Favorites"
                  icon={Heart}
                  on={() => {
                    reset();
                    archive(false);
                    change({ ...defaults, favorites: true });
                    switchTo(0);
                  }}
                />
                <Action
                  label={media ? "Grouped memories" : "All media"}
                  icon={Images}
                  on={() => {
                    individual(!media);
                    switchTo(0);
                  }}
                />
                <Action
                  label="Add a memory"
                  icon={Plus}
                  on={() => {
                    close();
                    add();
                  }}
                />
                {mode === 0 && (
                  <>
                    <T>Gallery columns</T>
                    <Row>
                      {[2, 3, 4].map((n) => (
                        <B
                          key={n}
                          active={cols === n}
                          on={() => {
                            density(n);
                            switchTo(0);
                          }}
                        >
                          {String(n)}
                        </B>
                      ))}
                    </Row>
                  </>
                )}
              </>
            ) : sheet === "Add to collection" ? (
              <>
                {albums.map((a) => (
                  <Action
                    key={a.id}
                    label={a.name}
                    icon={Layers}
                    on={() => join(a.id)}
                  />
                ))}
                <Field label="New collection" value={name} set={rename} />
                {!!name.trim() &&
                  !albums.some(
                    (a) => a.name.toLowerCase() === name.trim().toLowerCase(),
                  ) && (
                    <B
                      active
                      on={() => {
                        const id = randomUUID();
                        repo.album({ id, name: name.trim(), cover: "" });
                        join(id);
                      }}
                    >
                      Create and add
                    </B>
                  )}
              </>
            ) : (
              <>
                <Row>
                  <B
                    active={!draft.old}
                    on={() => setDraft({ ...draft, old: false })}
                  >
                    Newest
                  </B>
                  <B
                    active={draft.old}
                    on={() => setDraft({ ...draft, old: true })}
                  >
                    Oldest
                  </B>
                  <B
                    active={draft.favorites}
                    on={() =>
                      setDraft({ ...draft, favorites: !draft.favorites })
                    }
                  >
                    Favorites
                  </B>
                </Row>
                <DateRangePicker
                  from={draft.from}
                  to={draft.to}
                  set={(period) => setDraft({ ...draft, ...period })}
                />
                <Field
                  label="Location"
                  value={draft.location}
                  set={(location) => setDraft({ ...draft, location })}
                />
                <T>Media</T>
                <Row>
                  {["Photos", "Text only"].map((media) => (
                    <B
                      key={media}
                      active={draft.media === media}
                      on={() =>
                        setDraft({
                          ...draft,
                          media: draft.media === media ? "" : media,
                        })
                      }
                    >
                      {media}
                    </B>
                  ))}
                </Row>
                <T>Category</T>
                <Row>
                  {Array.from(new Set(base.map((m) => m.category))).map(
                    (cat) => (
                      <B
                        key={cat}
                        active={cat === draft.cat}
                        on={() =>
                          setDraft({
                            ...draft,
                            cat: cat === draft.cat ? "" : cat,
                          })
                        }
                      >
                        {cat}
                      </B>
                    ),
                  )}
                </Row>
                {!!albums.length && (
                  <>
                    <T>Collection</T>
                    <Row>
                      {albums.map((a) => (
                        <B
                          key={a.id}
                          active={a.id === draft.album}
                          on={() =>
                            setDraft({
                              ...draft,
                              album: a.id === draft.album ? "" : a.id,
                            })
                          }
                        >
                          {a.name}
                        </B>
                      ))}
                    </Row>
                  </>
                )}
                <B
                  active
                  on={() => {
                    const { date, cat, album, old, ...rest } = draft;
                    apply({ date, cat, album });
                    sort(old);
                    change(rest);
                    remember(0);
                    close();
                  }}
                >
                  Show results
                </B>
                <B on={() => setDraft({ ...defaults, ...all, old: false })}>
                  Clear all
                </B>
              </>
            )}
          </Sheet>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
