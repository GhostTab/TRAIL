import test from "node:test";
import assert from "node:assert/strict";
import { createLibrarySession, detailHistory } from "../src/libraryHistory";
import {
  eligible,
  summarize,
  activity,
  inPeriod,
  monthDays,
  anytime,
} from "../src/profileStats";
import type { Memory, Point } from "../src/store";
const m: Memory = {
  id: "one",
  category: "Other",
  date: "2024-02-29",
  end: "",
  title: "",
  place: null,
  notes: "only text",
  companions: "",
  rating: "",
  details: {},
  created: 99,
  updated: 99,
  photos: [],
  albums: [],
};
const p: Point = {
  id: "p",
  name: "Cafe",
  city: "",
  source: "",
  external: "",
  lat: null,
  lon: null,
};
const places = new Map([["p", p]]);
test("Collections -> album -> detail -> related detail -> Back restores the exact parent", () => {
  const h = createLibrarySession(),
    filters = { album: "", cat: "Concert", date: "" };
  const saved = {
    mode: 2,
    q: "concert",
    searching: true,
    cols: 1,
    collectionOffset: 556,
    offset: 300,
    archived: true,
    media: false,
    extra: {
      from: "2023",
      to: "2024",
      location: "Cebu",
      media: "",
      favorites: true,
    },
  };
  h.save(saved);
  assert.ok(h.pushCollection(filters, true));
  assert.equal(h.pushCollection(filters, true), false);
  h.save({ mode: 0, q: "", cols: 3, offset: 126 });
  let stack = detailHistory([], "a");
  stack = detailHistory(stack, "a");
  assert.deepEqual(stack, ["a"]);
  stack = detailHistory(stack, "b");
  assert.deepEqual(detailHistory(stack, "a"), ["a"]);
  stack = detailHistory(stack, "");
  assert.deepEqual(stack, ["a"]);
  stack = detailHistory(stack, "");
  assert.deepEqual(stack, []);
  assert.ok(h.nested);
  assert.equal(h.state.offset, 126);
  const entry = h.popCollection();
  assert.deepEqual(entry, { filters, old: true, session: saved });
  assert.deepEqual(h.state, saved);
  assert.equal(h.nested, false);
  assert.equal(h.popCollection(), undefined);
});
test("Back directly from a collection restores the Collections tab", () => {
  const h = createLibrarySession();
  h.pushCollection({ album: "", cat: "", date: "" }, false);
  h.save({ mode: 0 });
  assert.equal(h.popCollection()?.session.mode, 2);
});
test("Empty guest and first text-only memory need no places or images", () => {
  const empty = summarize([], places, new Set());
  assert.equal(empty.first, undefined);
  assert.deepEqual(empty.milestones, []);
  const one = summarize([m], places, new Set());
  assert.equal(one.photos, 0);
  assert.equal(one.first, m);
  assert.equal(one.places.length, 0);
  assert.equal(one.days.size, 1);
  assert.equal(one.favorites.length, 0);
});
test("Local insights exclude hidden IDs and count occurrence dates, places and album memberships accurately", () => {
  const items = eligible(
    [
      m,
      { ...m, id: "hidden", date: "1990", photos: ["x"] },
      {
        ...m,
        id: "later",
        date: "2025-06-01",
        created: 1,
        place: "p",
        albums: ["a", "b"],
      },
      {
        ...m,
        id: "past",
        date: "2020-03-02",
        created: 120,
        photos: ["a", "b"],
        place: "p",
        albums: ["a"],
      },
      { ...m, id: "unknown", date: "" },
    ],
    new Set(["hidden"]),
  );
  const s = summarize(items, places, new Set(["past", "hidden"]));
  assert.equal(s.items.length, 4);
  assert.equal(s.photos, 2);
  assert.equal(s.first?.id, "past");
  assert.equal(s.latest?.id, "later");
  assert.equal(s.days.size, 3);
  assert.equal(s.places.length, 1);
  assert.equal(s.albums.size, 2);
  assert.equal(s.favorites.length, 1);
  assert.deepEqual(activity(s, anytime), [
    ["2020", 1],
    ["2024", 1],
    ["2025", 1],
  ]);
  assert.deepEqual(inPeriod(items, { from: "2024-02", to: "2024-02" }), [m]);
  assert.equal(
    inPeriod(items, { from: "2024-02-29", to: "2025-06-01" }).length,
    2,
  );
});
test("Leap years, partial dates, monthly and annual recap grouping", () => {
  assert.equal(monthDays("2024-02").length, 29);
  assert.equal(monthDays("2025-02").length, 28);
  const rows = eligible(
    [
      m,
      { ...m, date: "2024-02", id: "month" },
      { ...m, date: "2024", id: "year" },
    ],
    new Set(),
  );
  const s = summarize(rows, places, new Set());
  assert.equal(s.years.get("2024")?.length, 3);
  assert.equal(s.months.get("2024-02")?.length, 2);
  assert.equal(s.days.size, 1);
  assert.equal(activity(s, { from: "2024", to: "2024" })[1][1], 2);
  assert.equal(activity(s, { from: "2024-02", to: "2024-02" })[28][1], 1);
});
test("Large libraries do not count media or memberships as separate experiences", () => {
  const s = summarize(
    Array.from({ length: 800 }, (_, i) => ({
      ...m,
      id: String(i),
      photos: ["1", "2"],
      albums: ["1", "2"],
    })),
    places,
    new Set(),
  );
  assert.equal(s.photos, 1600);
  assert.equal(s.categories[0][1].length, 800);
  assert.equal(s.days.size, 1);
});
