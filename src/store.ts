import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";

const id = z.uuid(),
  str = z.string().max(50000);
const date = str.refine(
  (d) =>
    !d ||
    (/^\d{4}(-\d{2}(-\d{2})?)?$/.test(d) &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d)),
);
export const Place = z
  .object({
    id,
    name: str.trim().min(1),
    city: str,
    lat: z.number().min(-90).max(90).nullable(),
    lon: z.number().min(-180).max(180).nullable(),
    source: str,
    external: str,
    address: str.optional(),
    category: str.optional(),
    saved: z.union([z.literal(0), z.literal(1)]).optional(),
  })
  .refine((p) => (p.lat === null) === (p.lon === null));
export type Point = z.infer<typeof Place>;
const Collection = z.object({
  id,
  name: str.trim().min(1),
  cover: z.union([id, z.literal("")]),
});
const Core = z.object({
  id,
  title: str,
  category: str.trim().min(1),
  place: id.nullable(),
  date,
  end: date,
  notes: str,
  companions: str,
  rating: z.string().regex(/^[1-5]?$/),
  details: z.record(z.string(), str),
  created: z.number(),
  updated: z.number(),
});
export const Visit = Core.extend({
  photos: z.array(id),
  albums: z.array(id),
}).refine((v) => !v.end || (!!v.date && v.end >= v.date));
export type Memory = z.infer<typeof Visit>;
export const Manifest = z.object({
  version: z.literal(1),
  places: z.array(Place),
  collections: z.array(Collection),
  memories: z.array(Visit),
  files: z.record(id, z.base64()),
});
export type Archive = z.infer<typeof Manifest>;
export function migrate(db: SQLiteDatabase) {
  db.execSync("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
  const version = db.getFirstSync<{ user_version: number }>(
    "PRAGMA user_version",
  )!.user_version;
  if (version > 2) throw Error("Upgrade Trail to open this archive");
  if (!version)
    db.withTransactionSync(() => {
      // Preserve an older, unrelated places schema rather than writing visits into it.
      const columns = db
        .getAllSync<{ name: string }>("PRAGMA table_info(places)")
        .map((c) => c.name);
      if (
        columns.length &&
        !["id", "name", "city", "lat", "lon", "source", "external"].every((k) =>
          columns.includes(k),
        )
      ) {
        const legacy = "legacy_places_" + Date.now();
        db.execSync("ALTER TABLE places RENAME TO " + legacy);
      }
      db.execSync(`
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS places(id TEXT PRIMARY KEY,name TEXT,city TEXT,lat REAL CHECK(lat BETWEEN -90 AND 90),lon REAL CHECK(lon BETWEEN -180 AND 180),source TEXT,external TEXT,CHECK((lat IS NULL)=(lon IS NULL)));
 CREATE INDEX IF NOT EXISTS labels ON places(name);
 CREATE TABLE IF NOT EXISTS collections(id TEXT PRIMARY KEY,name TEXT,cover TEXT);
 CREATE TABLE IF NOT EXISTS experiences(id TEXT PRIMARY KEY,title TEXT,category TEXT,place TEXT REFERENCES places(id),date TEXT,precision TEXT,end TEXT,notes TEXT,companions TEXT,rating TEXT,details TEXT,created INTEGER,updated INTEGER);
 CREATE INDEX IF NOT EXISTS dates ON experiences(date);
 CREATE INDEX IF NOT EXISTS venues ON experiences(place);
 CREATE INDEX IF NOT EXISTS titles ON experiences(title);
 CREATE INDEX IF NOT EXISTS categories ON experiences(category);
 CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,visit TEXT REFERENCES experiences(id) ON DELETE CASCADE,position INTEGER);
 CREATE INDEX IF NOT EXISTS gallery ON attachments(visit);
 CREATE TABLE IF NOT EXISTS experience_collections(visit TEXT REFERENCES experiences(id) ON DELETE CASCADE,album TEXT REFERENCES collections(id) ON DELETE CASCADE,PRIMARY KEY(visit,album));
 CREATE INDEX IF NOT EXISTS members ON experience_collections(album);
 PRAGMA user_version=1;`);
    });
  if (version < 2)
    db.withTransactionSync(() => {
      const columns = new Set(
        db
          .getAllSync<{ name: string }>("PRAGMA table_info(places)")
          .map((c) => c.name),
      );
      for (const col of ["address", "category", "saved"]) {
        if (!columns.has(col))
          db.execSync(
            "ALTER TABLE places ADD COLUMN " +
              col +
              (col === "saved"
                ? " INTEGER NOT NULL DEFAULT 0"
                : " TEXT NOT NULL DEFAULT ''"),
          );
      }
      db.execSync(
        "CREATE INDEX IF NOT EXISTS place_external ON places(external); PRAGMA user_version=2",
      );
    });
}
export function repository(db: SQLiteDatabase) {
  function album(a: z.infer<typeof Collection>) {
    Collection.parse(a);
    db.runSync(
      "INSERT INTO collections VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,cover=excluded.cover",
      a.id,
      a.name,
      a.cover,
    );
  }
  function place(p: Point) {
    Place.parse(p);
    db.runSync(
      "INSERT INTO places(id,name,city,lat,lon,source,external,address,category,saved) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET address=coalesce(nullif(places.address,''),excluded.address), category=coalesce(nullif(places.category,''),excluded.category)",
      p.id,
      p.name,
      p.city,
      p.lat,
      p.lon,
      p.source,
      p.external,
      p.address || "",
      p.category || "",
      p.saved || 0,
    );
  }
  function write(m: Memory) {
    const v = Visit.parse(m);
    db.runSync("DELETE FROM experiences WHERE id=?", v.id);
    db.runSync(
      "INSERT INTO experiences VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      v.id,
      v.title,
      v.category,
      v.place,
      v.date,
      ({ 4: "year", 7: "month", 10: "day" } as Record<number, string>)[
        v.date.length
      ] || "unknown",
      v.end,
      v.notes,
      v.companions,
      v.rating,
      JSON.stringify(v.details),
      v.created,
      v.updated,
    );
    v.photos.forEach((p, i) =>
      db.runSync("INSERT INTO attachments VALUES(?,?,?)", p, v.id, i),
    );
    v.albums.forEach((a) =>
      db.runSync("INSERT INTO experience_collections VALUES(?,?)", v.id, a),
    );
  }
  function read() {
    const photos = db.getAllSync<{ visit: string; id: string }>(
      "SELECT * FROM attachments ORDER BY position",
    );
    const links = db.getAllSync<{ visit: string; album: string }>(
      "SELECT * FROM experience_collections",
    );
    function group(rows: { visit: string; value: string }[]) {
      const result = new Map<string, string[]>();
      for (const row of rows) {
        const list = result.get(row.visit) || [];
        list.push(row.value);
        result.set(row.visit, list);
      }
      return result;
    }
    const images = group(photos.map((x) => ({ visit: x.visit, value: x.id })));
    const groups = group(
      links.map((x) => ({ visit: x.visit, value: x.album })),
    );
    const memories = db
      .getAllSync<Omit<Memory, "details"> & { details: string }>(
        "SELECT * FROM experiences ORDER BY date DESC,created DESC",
      )
      .map((v) =>
        Visit.parse({
          ...v,
          details: JSON.parse(v.details),
          photos: images.get(v.id) || [],
          albums: groups.get(v.id) || [],
        }),
      );
    return {
      memories,
      places: db.getAllSync<Point>("SELECT * FROM places"),
      collections: db.getAllSync<Archive["collections"][number]>(
        "SELECT * FROM collections",
      ),
    };
  }
  return {
    read,
    keepsakeIds: () =>
      db
        .getAllSync<{ value: string }>(
          "SELECT value FROM settings WHERE key LIKE 'keepsakes.%'",
        )
        .flatMap(({ value }) =>
          (JSON.parse(value) as { id: string }[]).map((item) => item.id),
        ),
    completeJourney: (
      name: string,
      likes: string[],
      memory?: Memory,
      p?: Point,
    ) =>
      db.withTransactionSync(() => {
        if (memory) {
          if (p) place(p);
          write({ ...memory, place: p?.id ?? null });
        }
        for (const [key, value] of [
          ["name", name.trim()],
          ["likes", JSON.stringify(likes)],
          ["done", "1"],
        ]) {
          db.runSync("INSERT OR REPLACE INTO settings VALUES(?,?)", key, value);
        }
        db.runSync("DELETE FROM settings WHERE key='journey'");
      }),
    bookmark: (p: Point, saved: boolean) =>
      db.withTransactionSync(() => {
        place(p);
        const times: Record<string, number> = JSON.parse(
          db.getFirstSync<{ value: string }>(
            "SELECT value FROM settings WHERE key='map.savedAt'",
          )?.value || "{}",
        );
        if (saved) times[p.id] = Date.now();
        else delete times[p.id];
        db.runSync(
          "INSERT OR REPLACE INTO settings VALUES('map.savedAt',?)",
          JSON.stringify(times),
        );
        db.runSync("UPDATE places SET saved=? WHERE id=?", saved ? 1 : 0, p.id);
        db.runSync(
          "DELETE FROM places WHERE id=? AND saved=0 AND NOT EXISTS(SELECT 1 FROM experiences WHERE place=places.id)",
          p.id,
        );
      }),
    album,
    setMemberships: (
      visit: string,
      ids: string[],
      create?: z.infer<typeof Collection>,
    ) =>
      db.withTransactionSync(() => {
        if (create) album(create);
        db.runSync("DELETE FROM experience_collections WHERE visit=?", visit);
        for (const key of new Set(ids))
          db.runSync(
            "INSERT INTO experience_collections(visit,album) VALUES(?,?)",
            visit,
            key,
          );
        db.runSync(
          "UPDATE collections SET cover='' WHERE cover=? AND NOT EXISTS (SELECT 1 FROM experience_collections WHERE visit=? AND album=collections.id)",
          visit,
          visit,
        );
      }),
    get: (k: string) =>
      db.getFirstSync<{ value: string }>(
        "SELECT value FROM settings WHERE key=?",
        k,
      )?.value || "",
    set: (k: string, s: string) =>
      db.runSync("INSERT OR REPLACE INTO settings VALUES(?,?)", k, s),
    draft: () =>
      db.getFirstSync<{ value: string }>("SELECT value FROM drafts")?.value,
    stash: (s: string) =>
      db.runSync("INSERT OR REPLACE INTO drafts VALUES('current',?)", s),
    clear: () => db.runSync("DELETE FROM drafts"),
    save: (
      v: Memory,
      p?: Point,
      preserveDraft = false,
      metadata: Record<string, string> = {},
    ) =>
      db.withTransactionSync(() => {
        if (p) place(p);
        write(v);
        for (const [key, value] of Object.entries(metadata))
          db.runSync("INSERT OR REPLACE INTO settings VALUES(?,?)", key, value);
        if (!preserveDraft) db.runSync("DELETE FROM drafts");
        db.runSync(
          "DELETE FROM places WHERE saved=0 AND NOT EXISTS(SELECT 1 FROM experiences WHERE place=places.id)",
        );
      }),
    remove: (key: string) =>
      db.withTransactionSync(() => {
        db.runSync("DELETE FROM settings WHERE key=?", "keepsakes." + key);
        db.runSync("DELETE FROM experiences WHERE id=?", key);
        db.runSync(
          "DELETE FROM places WHERE saved=0 AND NOT EXISTS(SELECT 1 FROM experiences WHERE place=places.id)",
        );
      }),
    drop: (key: string) =>
      db.runSync("DELETE FROM collections WHERE id=?", key),
    restore: (input: unknown) => {
      const a = Manifest.parse(input);
      db.withTransactionSync(() => {
        a.places.forEach(place);
        a.collections.forEach((c) => {
          if (!db.getFirstSync("SELECT id FROM collections WHERE id=?", c.id))
            album(c);
        });
        a.memories.forEach((m) => {
          if (!db.getFirstSync("SELECT id FROM experiences WHERE id=?", m.id)) {
            if (m.photos.some((k) => !a.files[k])) throw Error("Missing image");
            write(m);
          }
        });
      });
    },
  };
}

// Expo uses this function's identity to decide whether to reopen the database.
export async function initializeTrail(db: SQLiteDatabase) {
  migrate(db);
}
export function shouldShowWelcome(repo: ReturnType<typeof repository>) {
  return !repo.get("done") && !repo.get("welcomeSeen") && !repo.get("journey");
}
export function snapshot(repo: ReturnType<typeof repository>) {
  return {
    archive: repo.read(),
    savedDraft: repo.draft(),
    savedJourney: repo.get("journey"),
  };
}
