import { ArrowLeft, Camera, Layers, Tag } from "lucide-react-native";
import {
  Header,
  IconButton,
  Sheet,
  Action,
  Notice,
  feedback,
  toast,
} from "./kit";
import React, { useState, useEffect } from "react";
import { View, BackHandler } from "react-native";
import { randomUUID as uuid } from "expo-crypto";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import { Image } from "expo-image";
import { Page, B, Field, Row, T, photo } from "./ui";
import {
  Visit,
  Place,
  type Memory,
  type Point,
  type repository,
} from "./store";
import { DatePicker } from "./DatePicker";
import { LocationPicker } from "./maps";
export const categories: Record<string, string[]> = {
  Place: ["Story"],
  Restaurant: ["Dishes", "Occasion"],
  Café: ["Drinks", "Atmosphere"],
  Concert: ["Artist", "Tour", "Setlist"],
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
};
type Props = {
  repo: ReturnType<typeof repository>;

  start: Draft;
  exit: () => void;
};

export default function Editor({ repo, start, exit }: Props) {
  const [error, warn] = useState(""),
    [picker, show] = useState(false);
  const [step, next] = useState(3),
    [m, set] = useState(start.m),
    [p, pin] = useState(start.p);
  const [{ places, collections, memories }] = useState(repo.read);
  const [full, expand] = useState(memories.some((x) => x.id === start.m.id));
  const patch = (x: Partial<Memory>) => set((old) => ({ ...old, ...x }));
  function finish() {
    exit();
  }
  function cancel() {
    if (m === start.m && p === start.p) return finish();
    feedback("Leave this memory?", undefined, [
      { text: "Keep editing" },
      {
        text: "Save draft",
        onPress: () => {
          repo.stash(JSON.stringify({ m, p }));
          toast("Draft saved");
          finish();
        },
      },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          repo.clear();
          finish();
        },
      },
    ]);
  }
  function back() {
    if (step === 3) cancel();
    else next(step - 1);
  }
  useEffect(() => {
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => h.remove();
  });
  function advance() {
    if (
      step === 3 &&
      (!m.category.trim() || (p && !Place.safeParse(p).success))
    )
      return warn("Choose a category and name your place, or remove the pin.");
    warn("");
    next(step + 1);
  }
  function save() {
    if (p && !Place.safeParse(p).success) {
      next(3);
      return warn("Name the pin or remove it before continuing.");
    }
    if (!Visit.safeParse(m).success)
      return warn("Choose a category, a valid date and a rating from 1 to 5.");
    try {
      repo.save(
        {
          ...m,
          place: p?.id ?? null,
          title: m.title.trim(),
          updated: Date.now(),
          details: Object.fromEntries(
            Object.entries(m.details).filter(([k]) =>
              (Object.prototype.hasOwnProperty.call(categories, m.category)
                ? categories[m.category]
                : categories.Other
              ).includes(k),
            ),
          ),
          albums: m.albums.filter((k) => collections.some((a) => a.id === k)),
        },
        p,
        false,
      );
      toast(
        memories.some((v) => v.id === m.id) ? "Memory updated" : "Memory saved",
      );
      finish();
    } catch {
      warn("Could not save. Check storage and try again.");
    }
  }
  async function pick() {
    try {
      const r = await Picker.launchImageLibraryAsync({
        allowsMultipleSelection: true,
        quality: 0.85,
        mediaTypes: ["images"],
      });
      if (r.assets) {
        const keys = r.assets.map((a) => {
          const key = uuid();
          new File(a.uri).copy(photo(key));
          return key;
        });
        patch({ photos: [...m.photos, ...keys] });
      }
    } catch {
      feedback("Photo unavailable", "Check photo access and free space.");
    }
  }
  return (
    <Page key={step}>
      <Header
        title={
          step === 3
            ? memories.some((v) => v.id === m.id)
              ? "Edit memory"
              : "New memory"
            : "When was it?"
        }
        leading={<IconButton icon={ArrowLeft} label="Go back" on={back} />}
      />
      {!!error && <Notice text={error} error />}
      {step === 3 && (
        <>
          <LocationPicker {...{ places, p, pin }} />
          <Field
            label="Experience or event title · optional"
            value={m.title}
            set={(title) => patch({ title })}
          />
          <Action
            icon={Tag}
            label={m.category || "Choose category"}
            detail="Category"
            on={() => show(true)}
          />
          {picker && (
            <Sheet title="Category" close={() => show(false)}>
              <Row>
                {Object.keys(categories).map((c) => (
                  <B
                    key={c}
                    active={m.category === c}
                    on={() => {
                      patch({ category: c, end: c === "Travel" ? m.end : "" });
                      show(false);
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
              <B active on={() => show(false)}>
                Done
              </B>
            </Sheet>
          )}
        </>
      )}
      {step === 4 && (
        <>
          <DatePicker
            label="Experience date"
            value={m.date}
            set={(date) =>
              patch({ date, end: !date || m.end < date ? "" : m.end })
            }
          />
          {m.category === "Travel" && !!m.date && (
            <DatePicker
              label="Through"
              value={m.end}
              empty="No end date"
              set={(end) =>
                end && end < m.date
                  ? warn("Choose an end date on or after the start")
                  : patch({ end })
              }
            />
          )}
          <Field
            multi
            label="What do you want to remember?"
            value={m.notes}
            set={(notes) => patch({ notes })}
          />
          {m.photos.map((k) => (
            <View key={k}>
              {photo(k).exists ? (
                <Image
                  source={photo(k).uri}
                  style={{ height: 180, borderRadius: 20 }}
                />
              ) : (
                <T>Missing photo</T>
              )}
              <Row>
                <B
                  on={() =>
                    patch({ photos: [k, ...m.photos.filter((x) => x !== k)] })
                  }
                >
                  Make first
                </B>
                <B
                  on={() => {
                    patch({ photos: toggle(m.photos, k) });
                    toast("Photo removed", "info", () =>
                      set((prev) =>
                        prev.photos.includes(k)
                          ? prev
                          : { ...prev, photos: [...prev.photos, k] },
                      ),
                    );
                  }}
                >
                  Remove
                </B>
              </Row>
            </View>
          ))}
          <Action icon={Camera} label="Add photos" on={pick} />
          <Action
            icon={Layers}
            label={full ? "Fewer details" : "Details & collections"}
            on={() => expand(!full)}
          />
          {full && (
            <>
              <Field
                label="Companions"
                value={m.companions}
                set={(companions) => patch({ companions })}
              />
              <Field
                label="Rating · 1–5"
                value={m.rating}
                set={(rating) => patch({ rating })}
              />
              {(Object.prototype.hasOwnProperty.call(categories, m.category)
                ? categories[m.category]
                : categories.Other
              ).map((k) => (
                <Field
                  key={k}
                  label={k}
                  value={m.details[k] || ""}
                  set={(v) => patch({ details: { ...m.details, [k]: v } })}
                />
              ))}
              <Row>
                {collections.map((a) => (
                  <B
                    key={a.id}
                    active={m.albums.includes(a.id)}
                    on={() => patch({ albums: toggle(m.albums, a.id) })}
                  >
                    {a.name}
                  </B>
                ))}
              </Row>
            </>
          )}
        </>
      )}
      <B active on={() => (step === 4 ? save() : advance())}>
        {step === 4
          ? "Save memory"
          : step === 3 && !p
            ? "Continue without location"
            : "Continue"}
      </B>
    </Page>
  );
}
