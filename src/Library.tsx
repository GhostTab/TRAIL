import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { Check, Plus } from "lucide-react-native";
import { Action, Sheet, Notice, toast } from "./kit";
import { useT, B, T, Field, Row } from "./ui";
import type { Archive, Memory, repository } from "./store";
import { randomUUID } from "expo-crypto";

import { DatePicker } from "./DatePicker";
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
