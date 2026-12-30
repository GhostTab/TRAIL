import { reorder, meaningful, metadata } from "../src/journalModel";
import {
  toggleMark,
  readMarks,
  changeMark,
  browse,
  placeRows,
} from "../src/placeStatus";
import { DatabaseSync } from "node:sqlite";
import { randomUUID as uuid } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { migrate, repository } from "../src/store.ts";
function setup(raw = new DatabaseSync(":memory:")) {
  const db = {
    execSync: (s: string) => raw.exec(s),
    getFirstSync: (s: string, ...a: string[]) => raw.prepare(s).get(...a),
    getAllSync: (s: string) => raw.prepare(s).all(),
    runSync: (s: string, ...a: string[]) => raw.prepare(s).run(...a),
    withTransactionSync: (f: () => void) => {
      raw.exec("BEGIN");
      try {
        f();
        raw.exec("COMMIT");
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as Parameters<typeof migrate>[0];
  migrate(db);
  migrate(db);
  return repository(db);
}
const p = {
  id: uuid(),
  name: "Fixture",
  source: "manual",
  city: "",
  external: "",
  lat: null,
  lon: null,
};
const a = { id: uuid(), name: "test", cover: "" };
const v = {
  id: uuid(),
  title: "",
  place: p.id,
  category: "Other",
  date: "2020-02",
  end: "",
  rating: "",
  companions: "",
  notes: "",
  details: {},
  created: 1,
  updated: 1,
  photos: [] as string[],
  albums: [a.id],
};

test("date, time, mood and place alone do not count as an experience", () => {
  assert.equal(
    meaningful({ ...v, details: { Time: "14:00", Mood: "Calm" } }, []),
    false,
  );
  for (const m of [
    { title: "Day" },
    { notes: "A paragraph" },
    { details: { Event: "Opening night" } },
    { photos: [uuid()] },
  ])
    assert.equal(meaningful({ ...v, ...m }, []), true);
  assert.equal(meaningful(v, [{ id: uuid(), caption: "" }]), true);
});
test("capture dates and signed GPS suggestions do not shift time zones", () => {
  assert.deepEqual(
    metadata({
      DateTimeOriginal: "2020:02:29 00:01:00",
      GPSLongitude: 12,
      GPSLatitude: 3,
      GPSLongitudeRef: "W",
    }),
    { date: "2020-02-29", coords: { lat: 3, lon: -12 } },
  );
  assert.equal(metadata({ DateTimeOriginal: "2023:02:29" }).date, undefined);
});
test("200 photos, cover, collection and draft survive a failed transaction", () => {
  const db = setup();
  const ids = Array.from({ length: 200 }, () => uuid());
  const photos = reorder(reorder(ids, 199, 2), 2, 0);
  assert.equal(photos[0], ids[199]);
  assert.equal(new Set(photos).size, 200);
  const m = { ...v, photos, place: null };
  const items = [{ id: uuid(), caption: "Private" }];
  const draft = JSON.stringify({ m, items });
  db.stash(draft);
  const settings = { ["keepsakes." + m.id]: JSON.stringify(items) };
  assert.throws(() => db.save(m, undefined, false, settings));
  assert.equal(db.draft(), draft);
  assert.equal(db.get("keepsakes." + m.id), "");
  assert.deepEqual(db.read().memories, []);
  db.album(a);
  db.save(m, undefined, false, settings);
  assert.equal(db.draft(), undefined);
  assert.deepEqual(db.read().memories[0], m);
  assert.equal(db.get("keepsakes." + m.id), JSON.stringify(items));
  assert.deepEqual(db.keepsakeIds(), [items[0].id]);
  assert.ok(!db.read().memories[0].photos.includes(items[0].id));
  db.save({ ...m, notes: "Edited" });
  assert.equal(db.read().memories.length, 1);
  assert.equal(db.read().memories[0].notes, "Edited");
  assert.deepEqual(db.keepsakeIds(), [items[0].id]);
  db.remove(m.id);
  assert.deepEqual(db.keepsakeIds(), []);
});
test("legacy marks, favorites, bookmarks and two linked memories remain independent", () => {
  const db = setup();
  db.set("map.marks", JSON.stringify({ [p.id]: { point: p, kind: "Lived" } }));
  changeMark(db, p, "Favorite");
  changeMark(db, p, "Visited");
  db.bookmark(p, true);
  db.save({ ...v, albums: [], notes: "First" }, p);
  db.save({ ...v, id: uuid(), albums: [], notes: "Again" }, p);
  const data = db.read();
  const rows = placeRows(data.places, data.memories, readMarks(db), {});
  assert.equal(rows.length, 1);
  assert.equal(rows[0].items.length, 2);
  assert.deepEqual(rows[0].flags, ["Bookmark", "Lived", "Favorite", "Visited"]);
  assert.equal(db.get("library.likes"), "");
  db.bookmark(p, false);
  changeMark(db, p, "Lived");
  changeMark(db, p, "Visited");
  changeMark(db, p, "Favorite");
  assert.equal(db.read().places.length, 1);
  assert.equal(db.read().memories.length, 2);
  assert.deepEqual(readMarks(db), {});
});
test("offline browsing separates branches and only orders by explicit visits", () => {
  const other = { ...p, id: uuid(), address: "Cebu, Philippines" };
  const marks = toggleMark(
    toggleMark({}, p, "Visited", "2024"),
    other,
    "Favorite",
  );
  const rows = placeRows([p, other, p], [v], marks, {});
  assert.equal(rows.length, 2);
  assert.equal(
    browse(rows, "PHILIPPINES", "Favorite", "Alphabetical", () => 0)[0].p.id,
    other.id,
  );
  assert.equal(
    browse(rows, "", "All", "Recently visited", () => 0)[0].p.id,
    p.id,
  );
  assert.equal(browse(rows, "", "All", "Most memories", () => 0)[0].p.id, p.id);
  assert.equal(
    browse(rows, "", "All", "Nearest", (x) => (x.id === p.id ? 5 : 1))[0].p.id,
    other.id,
  );
  assert.equal(
    browse(rows, "", "Bookmark", "Recently saved", () => 0).length,
    0,
  );
});
