import test from "node:test";
import assert from "node:assert/strict";
import { timeline, dropOrder, greeting } from "../src/homeTrail";
import { guideLines } from "../src/journey";
import type { Memory } from "../src/store";

const today = "2026-12-29";
function memory(id: string, date: string, created = 0): Memory {
  return {
    id,
    date,
    title: "",
    category: "Other",
    place: null,
    end: "",
    notes: "A moment",
    rating: "",
    companions: "",
    details: {},
    photos: [id],
    albums: [],
    created,
    updated: created,
  };
}
test("Home handles empty, first, undated, same-day and large histories", () => {
  assert.deepEqual(timeline([], today), []);
  const first = { ...memory("one", today), photos: [] };
  assert.equal(timeline([first], today)[0].separator, "Today");
  const batch = Array.from({ length: 1500 }, (_, i) =>
    memory(String(i), "2020-12-10", i),
  );
  const rows = timeline(
    [
      ...batch,
      first,
      memory("none", ""),
      memory("y", "2026-12-28"),
      memory("two", today, 10),
    ],
    today,
  );
  assert.equal(rows[0].memory.id, "two");
  assert.equal(rows[1].separator, "");
  assert.equal(rows[2].separator, "Yesterday");
  assert.equal(rows[3].memory.id, "1499");
  assert.equal(rows.at(-1)?.separator, "Undated");
  assert.equal(rows.length, 1504);
});
test("Memory Drop ranks past anniversaries, favorites and unseen moments, excluding unsuitable memories", () => {
  const anniversary = memory("same", "2024-12-29");
  const favorite = { ...memory("fav", "2026-10"), rating: "5" };
  const older = memory("old", "2020");
  const list = [
    memory("now", today),
    memory("future", "2027"),
    memory("month", "2026-12"),
    memory("unknown", ""),
    { ...memory("text", "2024"), photos: [] },
    ...["hidden", "archived", "private", "deleted", "excluded"].map((key) => ({
      ...memory(key, "2019"),
      details: { [key]: "true" },
    })),
    favorite,
    older,
    anniversary,
  ];
  assert.deepEqual(
    dropOrder(list, today, [], {}).map((m) => m.id),
    ["same", "fav", "old"],
  );
  assert.equal(dropOrder(list, today, ["same"], { fav: today })[0].id, "old");
  assert.equal(dropOrder([], today, [], {}).length, 0);
});
test("Greeting follows local hours and guide personalizes only when a name exists", () => {
  assert.equal(greeting(9, "Loren"), "Good morning, Loren.");
  assert.equal(greeting(13, ""), "Good afternoon.");
  assert.equal(greeting(18, "Jo"), "Good evening, Jo.");
  assert.equal(guideLines("Loren")[0], "Before we start, Loren...");
  assert.equal(guideLines("")[0], "Before we start...");
  assert.equal(guideLines("").length, 8);
  assert.equal(guideLines("").at(-1), "Ready to begin?");
});
