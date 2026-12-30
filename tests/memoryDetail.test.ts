import test from "node:test";
import assert from "node:assert/strict";
import { advance, canRelive, detailContent, mosaic } from "../src/memoryDetail";
import { formatDate } from "../src/dateSelection";
import { detailHistory } from "../src/libraryHistory";
import type { Memory, Point } from "../src/store";
const m = {
  title: "",
  category: "Concert",
  date: "2025-07-02",
  end: "",
  details: {},
  notes: "",
  photos: [],
} as unknown as Memory;

test("original titles, place names and calendar-only dates provide accurate detail headings", () => {
  const p = { name: "Town Hall" } as Point;
  assert.equal(
    detailContent({ ...m, title: "Opening night" }, p).title,
    "Opening night",
  );
  assert.equal(detailContent(m, p).title, p.name);
  assert.equal(detailContent(m).title, formatDate(m.date));
  assert.equal(detailContent({ ...m, date: "" }).title, m.category);
  assert.deepEqual(detailContent(m).facts, []);
});
test("display facts omit empty fields, repeated metadata and control flags", () => {
  const details = {
    Time: "18:35",
    Mood: "Calm",
    Artist: "Duo",
    Event: "",
    private: "true",
    hidden: "0",
  };
  const v = detailContent({ ...m, details });
  assert.deepEqual(v.facts, [["Artist", "Duo"]]);
  assert.equal(details.Time, "18:35");
  assert.ok(v.excluded);
});
test("no mosaic or automatic playback for absent or single available images", () => {
  for (const ids of [[], ["cover"]]) {
    assert.deepEqual(mosaic(ids), []);
    assert.equal(canRelive(ids, false, false), false);
  }
  assert.equal(advance(0, 0, 1), 0);
});
test("mosaics skip the cover, limit previews and preserve order for a 200-photo memory", () => {
  const ids = Array.from({ length: 200 }, (_, i) => "photo-" + i);
  const tiles = mosaic(ids);
  assert.deepEqual(
    tiles.map((t) => t.id),
    ids.slice(1, 5),
  );
  assert.deepEqual(
    tiles.map((t) => t.remaining),
    [0, 0, 0, 195],
  );
  assert.equal(mosaic(ids.slice(0, 5))[3].remaining, 0);
  assert.equal(advance(0, 200, -1), 199);
  assert.equal(advance(199, 200, 1), 0);
  assert.equal(advance(67, 200, 1), 68);
});
test("Relive eligibility excludes archived, hidden and private records", () => {
  const ids = ["cover", "next"];
  assert.equal(canRelive(ids, false, false), true);
  assert.equal(canRelive(ids, false, true), false);
  for (const key of [
    "private",
    "excluded",
    "excludeFromRelive",
    "hidden",
    "archived",
    "deleted",
  ]) {
    const { excluded } = detailContent({ ...m, details: { [key]: "YES" } });
    assert.equal(canRelive(ids, excluded, false), false);
  }
});
test("related memory Back returns to the original detail, then clears the detail stack", () => {
  const related = detailHistory(["first"], "related");
  assert.deepEqual(detailHistory(related, ""), ["first"]);
  assert.deepEqual(detailHistory(["first"], ""), []);
});
