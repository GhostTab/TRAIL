import React, { useState } from "react";
import { View, Pressable, ScrollView, useWindowDimensions } from "react-native";
import Animated, {
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import {
  Grid2X2,
  List,
  SlidersHorizontal,
  Plus,
  Ellipsis,
  Trash2,
  Check,
  PenLine,
} from "lucide-react-native";
import {
  Sheet,
  IconButton,
  Header,
  Action,
  Empty,
  Segments,
  Card,
  feedback,
  toast,
  Notice,
} from "./kit";
import { useT, B, Field, Row, T, Hero } from "./ui";
import { DatePicker } from "./DatePicker";
import type { Archive, Memory, repository } from "./store";
import { randomUUID } from "expo-crypto";
type Collection = Archive["collections"][number];
export type Filters = { date: string; cat: string; album: string };
export const all = { date: "", cat: "", album: "" };
export function filtered(m: Memory, f: Filters) {
  return (
    (!f.cat || m.category === f.cat) &&
    (!f.album || m.albums.includes(f.album)) &&
    m.date.startsWith(f.date)
  );
}
export function FilterSheet({
  value,
  ordering,
  apply,
  close,
  collections,
  memories,
}: {
  value: Filters;
  ordering?: { old: boolean; sort: (old: boolean) => void };
  apply: (v: Filters) => void;
  close: () => void;
  collections: Collection[];
  memories: Memory[];
}) {
  const [f, set] = useState(value);
  const [oldest, setOldest] = useState(ordering?.old ?? false);
  return (
    <Sheet
      title={ordering ? "Filter and sort" : "Filter memories"}
      close={close}
    >
      {ordering && (
        <>
          <T size={19}>Sort by date</T>
          <Row>
            <B active={!oldest} on={() => setOldest(false)}>
              Newest first
            </B>
            <B active={oldest} on={() => setOldest(true)}>
              Oldest first
            </B>
          </Row>
        </>
      )}
      <DatePicker
        label="Date"
        value={f.date}
        empty="Any date"
        set={(date) => set({ ...f, date })}
      />
      <T size={19}>Category</T>
      <Row>
        {["", ...new Set(memories.map((x) => x.category))].map((cat) => (
          <B active={cat === f.cat} key={cat} on={() => set({ ...f, cat })}>
            {cat || "All"}
          </B>
        ))}
      </Row>
      {!!collections.length && (
        <>
          <T size={19}>Collection</T>
          <Row>
            {[{ id: "", name: "All" }, ...collections].map((c) => (
              <B
                active={c.id === f.album}
                key={c.id}
                on={() => set({ ...f, album: c.id })}
              >
                {c.name}
              </B>
            ))}
          </Row>
        </>
      )}
      <B
        active
        on={() => {
          ordering?.sort(oldest);
          apply(f);
          close();
        }}
      >
        Show {memories.filter((m) => filtered(m, f)).length} memories
      </B>
      <B
        on={() => {
          set(all);
          setOldest(false);
        }}
      >
        Reset
      </B>
    </Sheet>
  );
}
export function Albums({
  collections,
  memories,
  pick,
}: {
  collections: Collection[];
  memories: Memory[];
  pick: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 14 }}
    >
      {collections.map((c) => {
        const entries = memories.filter((v) => v.albums.includes(c.id)),
          cover = entries.find((v) => v.id === c.cover) || entries[0];
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => pick(c.id)}
            style={{ width: 108, gap: 6 }}
            key={c.id}
          >
            <Hero m={cover} caption="" thumb />
            <T size={14}>{c.name}</T>
            <T size={12} muted>
              {entries.length} memories
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
type Props = {
  repo: ReturnType<typeof repository>;
  refresh: () => void;
  open: (id: string) => void;
  organize: (m: Memory) => void;
  title: (m: Memory) => string;
  add: () => void;
  grid: boolean;
  layout: (b: boolean) => void;
  old: boolean;
  sort: (b: boolean) => void;
  filters: Filters;
  apply: (f: Filters) => void;
  data: ReturnType<ReturnType<typeof repository>["read"]>;
};
export function Library({
  repo,
  refresh,
  open,
  organize,
  title,
  add,
  grid,
  layout,
  old,
  sort,
  filters,
  apply,
  data,
}: Props) {
  const { collections, memories } = data;
  const [sheet, show] = useState(""),
    [limit, more] = useState(24),
    [label, rename] = useState(""),
    [error, warn] = useState("");
  const a = collections.find((c) => c.id === filters.album);
  const items = memories.filter((m) => filtered(m, filters));
  if (old) items.reverse();
  const { width, fontScale } = useWindowDimensions();
  const two = grid && width >= 340 && fontScale < 1.4;
  function manage(newAlbum = false) {
    rename(newAlbum ? "" : a?.name || "");
    warn("");
    show(newAlbum ? "Create collection" : "Rename collection");
  }
  function pick(album: string) {
    apply({ ...filters, album });
    more(24);
  }
  return (
    <>
      <Header title={a?.name || "Archive"}>
        {a && (
          <IconButton
            icon={Ellipsis}
            label="Manage collection"
            on={() => show("Manage")}
          />
        )}
        <IconButton
          icon={Plus}
          label="Create collection"
          on={() => manage(true)}
        />
      </Header>
      {!!collections.length && !a && (
        <Albums {...{ collections, memories, pick }} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          {a ? (
            <B on={() => pick("")}>All memories</B>
          ) : (
            <T size={19}>
              {items.length === 1 ? "1 memory" : items.length + " memories"}
            </T>
          )}
        </View>
        <IconButton
          label="Filter and sort"
          icon={SlidersHorizontal}
          active={!!(filters.cat || filters.date || a || old)}
          on={() => show("Filter")}
        />
        <Segments
          items={[
            { label: "Grid", icon: Grid2X2 },
            { label: "List", icon: List },
          ]}
          index={grid ? 0 : 1}
          on={(i) => layout(!i)}
        />
      </View>
      {!items.length && (
        <Empty
          title={memories.length ? "No matches" : "Your archive starts here"}
        >
          {memories.length ? (
            <B
              on={() => {
                apply(all);
              }}
            >
              Clear filters
            </B>
          ) : (
            <B active on={add}>
              Add a memory
            </B>
          )}
        </Empty>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: 14,
        }}
      >
        {items.slice(0, limit).map((m) => (
          <Animated.View
            key={m.id}
            layout={LinearTransition.duration(230).reduceMotion(
              ReduceMotion.System,
            )}
            style={{ width: two ? "48.5%" : "100%" }}
          >
            <Card
              m={m}
              organize={() => organize(m)}
              title={title(m)}
              list={!grid}
              on={() => open(m.id)}
            />
          </Animated.View>
        ))}
      </View>
      {items.length > limit && <B on={() => more(limit + 24)}>Show more</B>}
      {sheet === "Filter" && (
        <FilterSheet
          {...{ collections, memories, apply }}
          value={filters}
          ordering={{ old, sort }}
          close={() => show("")}
        />
      )}
      {sheet === "Manage" && a && (
        <Sheet title={a.name} close={() => show("")}>
          <Action icon={PenLine} label="Rename" on={() => manage()} />
          <Action
            icon={Plus}
            label="Add a memory"
            on={() => {
              show("");
              add();
            }}
          />
          <T muted size={14}>
            To include existing memories, edit their collections. Choose a cover
            from the memory menu.
          </T>
          <Action
            danger
            icon={Trash2}
            label="Delete collection"
            on={() => {
              show("");
              feedback(
                "Delete collection?",
                "Your memories and photos will stay in the archive.",
                [
                  { text: "Keep" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      repo.drop(a.id);
                      pick("");
                      refresh();
                      toast("Collection deleted", "info");
                    },
                  },
                ],
              );
            }}
          />
        </Sheet>
      )}
      {sheet.endsWith("collection") && (
        <Sheet title={sheet} close={() => show("")}>
          <Field label="Name" value={label} set={rename} />
          {!!error && <Notice error text={error} />}
          {sheet.startsWith("Create") && (
            <Row>
              {(JSON.parse(repo.get("likes") || "[]") as string[]).map((s) => (
                <B key={s} on={() => rename(s)}>
                  {s}
                </B>
              ))}
            </Row>
          )}
          <B
            active
            on={() => {
              if (!label.trim()) return warn("Give the collection a name.");
              const prev = sheet.startsWith("Rename") ? a : undefined,
                id = prev?.id || randomUUID();
              repo.album({ id, name: label.trim(), cover: prev?.cover || "" });
              refresh();
              apply({ ...all, album: id });
              show("");
              toast(prev ? "Collection renamed" : "Collection created");
            }}
          >
            Save
          </B>
        </Sheet>
      )}
    </>
  );
}

export function MembershipSheet({
  memory,
  collections,
  repo,
  close,
  refresh,
}: {
  memory: Memory;
  collections: Archive["collections"];
  repo: ReturnType<typeof repository>;
  close: () => void;
  refresh: () => void;
}) {
  const t = useT();
  const [ids, set] = useState(memory.albums),
    [name, rename] = useState(""),
    [creating, create] = useState(!collections.length),
    [error, warn] = useState("");
  function save() {
    const label = name.trim();
    if (creating && !label) return warn("Give the collection a name.");
    if (
      label &&
      collections.some((c) => c.name.toLowerCase() === label.toLowerCase())
    )
      return warn("Select the existing collection above.");
    const next = label
      ? { id: randomUUID(), name: label, cover: "" }
      : undefined;
    try {
      repo.setMemberships(memory.id, next ? [...ids, next.id] : ids, next);
    } catch {
      return warn("Couldn’t save your changes. Try again.");
    }
    refresh();
    close();
    toast("Collections updated");
  }
  return (
    <Sheet title="Manage collections" close={close}>
      {collections.map((c) => {
        const checked = ids.includes(c.id);
        return (
          <Pressable
            key={c.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={c.name}
            onPress={() =>
              set((prev) =>
                prev.includes(c.id)
                  ? prev.filter((id) => id !== c.id)
                  : [...prev, c.id],
              )
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              minHeight: 48,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 7,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: checked ? t.accent : t.wash,
                borderWidth: checked ? 0 : 1,
                borderColor: t.sub,
              }}
            >
              {checked && <Check size={16} color="white" />}
            </View>
            <View style={{ flex: 1 }}>
              <T>{c.name}</T>
            </View>
          </Pressable>
        );
      })}
      {creating ? (
        <>
          <Field
            label="New collection"
            value={name}
            set={(v) => {
              rename(v);
              warn("");
            }}
          />
          {!!collections.length && (
            <B
              on={() => {
                create(false);
                rename("");
                warn("");
              }}
            >
              Cancel new collection
            </B>
          )}
        </>
      ) : (
        <Action icon={Plus} label="New collection" on={() => create(true)} />
      )}
      {!!error && <Notice text={error} error />}
      <B active on={save}>
        Save changes
      </B>
    </Sheet>
  );
}
