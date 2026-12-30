import test from "node:test";
import assert from "node:assert/strict";
import { locations, clusters, visible, validDate } from "../src/mapModel";
import type { Memory, Point } from "../src/store";
test("nearby sites across the antimeridian share a cluster", () => {
  const sites = locations([place("a", 179.99), place("b", -179.99)], []);
  assert.equal(
    clusters(sites, { ...world, longitude: 180, longitudeDelta: 1 }, 360)
      .length,
    1,
  );
});
const place = (id: string, lon: number | null = 0) =>
  ({ id, lat: lon === null ? null : 0, lon }) as Point;
const memory = (id: string, place: string) =>
  ({ id, place, photos: [] }) as Memory;
const world = {
  latitude: 0,
  longitude: 0,
  latitudeDelta: 160,
  longitudeDelta: 360,
};
test("empty, unmapped and text-only memories", () => {
  assert.deepEqual(clusters([], world, 360), []);
  const sites = locations(
    [place("a"), place("b", null)],
    [memory("one", "a"), memory("two", "b")],
  );
  assert.equal(clusters(sites, world, 360).length, 1);
  assert.equal(sites[0].items[0].id, "one");
});
test("separate place records sharing coordinates retain every original memory", () => {
  const sites = locations(
    [place("a"), place("b"), place("c", 0.001)],
    [memory("1", "b"), memory("2", "a"), memory("3", "a")],
  );
  assert.deepEqual(
    sites[0].items.map((m) => m.id),
    ["1", "2", "3"],
  );
  assert.equal(clusters(sites, world, 360).length, 1);
  assert.equal(
    clusters(sites, { ...world, longitudeDelta: 0.004 }, 360).length,
    2,
  );
  assert.equal(clusters(sites, world, 360, "0,0").length, 2);
});
test("large archives are culled at street zoom and clustered at world zoom", () => {
  const sites = locations(
    Array.from({ length: 700 }, (_, i) => place(String(i), (i - 350) / 2)),
    [],
  );
  assert.ok(clusters(sites, world, 400).length < 10);
  assert.equal(
    clusters(sites, { ...world, longitudeDelta: 0.01 }, 400).flat().length,
    1,
  );
  assert.ok(
    visible(place("a", -179), { ...world, longitude: 179, longitudeDelta: 6 }),
  );
});
test("lens accepts archive precision and rejects impossible dates", () => {
  for (const d of ["", "2024", "2024-02", "2024-02-29"])
    assert.ok(validDate(d));
  for (const d of ["2025-02-29", "2024-13", "202", "bad"])
    assert.ok(!validDate(d));
});
