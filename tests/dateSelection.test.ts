import test from "node:test";
import assert from "node:assert/strict";
import {
  civil,
  calendarGrid,
  allowed,
  intersects,
  selectEnd,
  localDate,
  key,
  parseDate,
  presets,
  formatDate,
} from "../src/dateSelection";
import {
  directory,
  browse,
  changeMark,
  readMarks,
  type Marks,
} from "../src/placeStatus";
import type { Point, repository } from "../src/store";

test("six calendar weeks align Sundays, month boundaries and leap centuries", () => {
  const feb = calendarGrid(2024, 2);
  assert.equal(feb.length, 42);
  assert.equal(feb[0], "2024-01-28");
  assert.equal(feb[4], "2024-02-01");
  assert.equal(feb[32], "2024-02-29");
  assert.equal(feb[33], "2024-03-01");
  assert.equal(calendarGrid(1900, 2).includes("1900-02-29"), false);
  assert.ok(calendarGrid(2000, 2).includes("2000-02-29"));
  assert.equal(calendarGrid(2026, 2)[0], "2026-02-01");
  assert.equal(key(civil(2026, 13)), "2027-01-01");
  assert.equal(key(civil(2026, 0)), "2025-12-01");
});
test("year and month precision survive parsing and historical years do not roll into the 1900s", () => {
  for (const v of ["0001", "0040-06", "1891-02-15", "2024-02", "2025"]) {
    assert.equal(key(parseDate(v)).slice(0, v.length), v);
    assert.ok(formatDate(v));
  }
  assert.equal(calendarGrid(1, 1)[0], "");
  assert.equal(calendarGrid(9999, 12).at(-1), "");
});
test("minimum and maximum bound direct selections and navigation independently", () => {
  const min = "1999-03-17",
    max = "2000-02-29";
  for (const d of ["1999-03-16", "1999-03", "2000-03-01"])
    assert.ok(!allowed(d, min, max));
  for (const d of [min, max, "2000-01-01"]) assert.ok(allowed(d, min, max));
  assert.ok(intersects("1999-03", min, max));
  assert.ok(!intersects("1999-02", min, max));
  assert.ok(!intersects("2001", min, max));
});
test("cross-year range selection orders reversed dates and preserves single-day selections", () => {
  assert.deepEqual(selectEnd("2026-01-10", "2025-12-28"), {
    from: "2025-12-28",
    to: "2026-01-10",
  });
  assert.deepEqual(selectEnd("2025-02-12", "2025-02-12"), {
    from: "2025-02-12",
    to: "2025-02-12",
  });
});
test("shortcuts use calendar arithmetic at local midnight across leap years and time zones", () => {
  const previous = process.env.TZ;
  try {
    for (const tz of [
      "Asia/Manila",
      "America/Los_Angeles",
      "Pacific/Kiritimati",
    ]) {
      process.env.TZ = tz;
      assert.equal(localDate(new Date(2024, 2, 10, 0, 1)), "2024-03-10");
      assert.equal(key(parseDate("2024-03-10")), "2024-03-10");
      assert.equal(presets("2024-03-01")[2].to, "2024-02-29");
      assert.equal(presets("2025-01-01")[0].from, "2024-12-29");
      assert.equal(presets("2025-01-01")[2].from, "2024-12-01");
      assert.equal(presets("2025-01-01")[4].to, "2024-12-31");
    }
  } finally {
    if (previous) process.env.TZ = previous;
    else delete process.env.TZ;
  }
});
const a = { id: "a", name: "Cafe", saved: 1, city: "Tacloban" } as Point,
  b = { ...a, id: "b", saved: 0 as const },
  c = { ...b, id: "c" };
test("directory counts explicit statuses once per stable place ID independently of search", () => {
  const marks: Marks = {
    a: { point: a, flags: ["Favorite", "Visited"], visit: "2020-08" },
    b: { point: b, flags: ["Visited", "Lived"], visit: "2024-02" },
  };
  const { rows, counts } = directory([a, a, b, c], marks, { a: 5 });
  assert.deepEqual(counts, [2, 1, 1, 2, 1]);
  assert.equal(
    browse(rows, "TACLO", "Visited", "Recently visited", () => 0)[0].p.id,
    "b",
  );
  assert.equal(browse(rows, "", "All", "Recently saved", () => 0)[0].p.id, "a");
  assert.equal(browse(rows, "", "Lived", "Alphabetical", () => 0)[0].p.id, "b");
  assert.equal(
    browse(rows, "", "Favorite", "Alphabetical", () => 0)[0].p.id,
    "a",
  );
  assert.deepEqual(directory([], {}, {}).counts, [0, 0, 0, 0, 0]);
});
test("removing Visited preserves the other statuses and restores a previously recorded date", () => {
  const values = new Map([
    [
      "map.marks",
      JSON.stringify({
        a: { point: a, flags: ["Visited", "Favorite"], visit: "2000-01" },
      }),
    ],
  ]);
  const repo = {
    get: (k: string) => values.get(k) || "",
    set: (k: string, v: string) => values.set(k, v),
  } as unknown as ReturnType<typeof repository>;
  changeMark(repo, a, "Visited");
  assert.deepEqual(readMarks(repo).a.flags, ["Favorite"]);
  changeMark(repo, a, "Visited");
  assert.equal(readMarks(repo).a.visit, "2000-01");
});
