import test from "node:test";
import assert from "node:assert/strict";
import {
  galleryTitle,
  galleryMetrics,
  anchorOffset,
  changeFlags,
  galleryRows,
  periodAt,
  searchIndex,
  matches,
  defaults,
  byDate,
  membership,
} from "../src/libraryModel";
import type { Memory } from "../src/store";
const memory: Memory = {
  id: "m",
  date: "2026-02-01",
  end: "",
  category: "Dining",
  place: "p",
  companions: "Lou",
  title: "Birthday",
  notes: "Cake",
  details: { restaurant: "Bluebird" },
  photos: [],
  albums: ["a"],
  created: 0,
  updated: 0,
  rating: "",
};
test("Empty, text only and 200-photo memories at every density", () => {
  for (const n of [2, 3, 4]) {
    assert.equal(galleryRows([], false, n, 80).rows.length, 0);
    const m = {
      ...memory,
      id: "photos",
      photos: Array.from({ length: 200 }, (_, i) => String(i)),
    };
    const grouped = galleryRows([memory, m], false, n, 80);
    assert.deepEqual(
      grouped.rows[1].cells.map((c) => c.photo),
      [undefined, "0"],
    );
    const media = galleryRows([memory, m], true, n, 80);
    assert.deepEqual(
      media.rows.flatMap((r) => r.cells.map((c) => c.photo)),
      m.photos,
    );
    assert.equal(media.rows.length, 1 + Math.ceil(200 / n));
  }
});
test("Scrubber and calendar groups across large libraries, year changes and undated entries", () => {
  const items = Array.from({ length: 10000 }, (_, i) => ({
    ...memory,
    id: String(i),
    date: i < 5000 ? memory.date : i < 9999 ? "2025-12-31" : "",
  }));
  const { rows, sticky } = galleryRows(items, false, 3, 92);
  assert.equal(sticky.length, 3);
  for (const i of sticky)
    assert.equal(periodAt(rows, sticky, rows[i].offset), i);
  assert.equal(byDate(items).get(memory.date)?.length, 5000);
});
test("Offline search and combined filters include locations, dates, details, people and albums", () => {
  const index = searchIndex({
    places: [
      {
        id: "p",
        name: "Park",
        city: "Cebu",
        lat: null,
        lon: null,
        source: "",
        external: "",
      },
    ],
    collections: [{ id: "a", name: "Family", cover: "" }],
    memories: [memory],
  });
  const f = {
    ...defaults,
    media: "Text only",
    from: "2026",
    to: "2026-02",
    location: "cebu",
    favorites: true,
  };
  for (const q of [
    "lou",
    "family",
    "bluebird",
    "February",
    "birthday",
    "park",
    "cake",
    "dining",
  ])
    assert.ok(matches(memory, index, q, f, new Set(["m"])));
  assert.ok(!matches(memory, index, "", f, new Set()));
  assert.ok(
    !matches(memory, index, "", { ...defaults, to: "2025" }, new Set()),
  );
});
test("Membership updates preserve other links and media", () => {
  const m = { ...memory, photos: ["1", "2"] };
  assert.deepEqual(membership(m, "a", true), ["a"]);
  assert.deepEqual(
    membership({ ...m, albums: membership(m, "b", true) }, "a", false),
    ["b"],
  );
  assert.deepEqual(m.photos, ["1", "2"]);
});

test("Multi-select archive and restore preserve photos, collections and other flags", () => {
  const items = [memory, { ...memory, id: "two", photos: ["a"] }];
  const original = JSON.stringify(items);
  const archived = changeFlags(new Set(["old"]), items, false);
  assert.equal(items.filter((m) => !archived.has(m.id)).length, 0);
  const restored = changeFlags(archived, items, true);
  assert.deepEqual([...restored], ["old"]);
  assert.equal(JSON.stringify(items), original);
});

test("Gallery titles prefer the supplied title, event, location, category and date", () => {
  const long = "A very long title ".repeat(30).trim();
  const m = { ...memory, title: "", details: { Event: "Finals" } };
  assert.equal(galleryTitle({ ...m, title: long }, "Park"), long);
  assert.equal(galleryTitle(m, "Park"), "Finals");
  assert.equal(galleryTitle({ ...m, details: {} }, "Park"), "Park");
  assert.equal(
    galleryTitle({ ...m, details: {} }, ""),
    "Dining \u00b7 1 February 2026",
  );
  assert.equal(
    galleryTitle({ ...m, category: "", details: {} }, ""),
    "1 February 2026",
  );
});
test("Gallery columns fit phone and tablet widths with space for captions", () => {
  for (const w of [320, 360, 390, 428, 768])
    for (const n of [1, 2, 3, 4])
      for (const scale of [1, 1.4]) {
        const g = galleryMetrics(w, n, scale);
        assert.ok(g.cell * n + 2 * g.inset + g.gap * (n - 1) <= w + 0.01);
        assert.ok(g.cover <= g.cell);
        if (n === 2) assert.ok(g.content >= g.cover + 72 * scale + 12);
      }
});
test("Changing layout preserves the leading memory below a sticky header", () => {
  const items = Array.from({ length: 40 }, (_, i) => ({
    ...memory,
    id: String(i),
  }));
  const grid = galleryRows(items, false, 2, 160, 264).rows;
  const list = galleryRows(items, false, 1, 100, 132).rows;
  const target = anchorOffset(grid, list, grid[6].offset - 44);
  assert.equal(
    list.find((r) => r.offset === target + 44)?.cells[0].id,
    grid[6].cells[0].id,
  );
});
