import test from "node:test";
import assert from "node:assert/strict";
import { homePlaces } from "../src/homePlaces";
import type { Point, Memory } from "../src/store";
test("home groups repeat visits, includes unpinned places and filters saved-only rows", () => {
  const places = [
    { id: "a", lat: null, lon: null },
    { id: "b", saved: 1 },
    { id: "c" },
  ] as Point[];
  const visits = [
    { place: "c", category: "Cafe" },
    { place: "a", category: "Other" },
    { place: "c", category: "Cafe" },
    { place: null },
  ] as Memory[];
  assert.deepEqual(
    homePlaces(places, visits, "").map((r) => [r.place.id, r.count]),
    [
      ["c", 2],
      ["a", 1],
      ["b", 0],
    ],
  );
  assert.deepEqual(
    homePlaces(places, visits, "Other").map((r) => r.place.id),
    ["a"],
  );
});
