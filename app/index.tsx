import { dailyHighlight, localDay } from "../src/trailStops";
import { TrailHighlight } from "../src/TrailHighlight";
import { homePlaces } from "../src/homePlaces";
import * as SplashScreen from "expo-splash-screen";
import Onboarding from "../src/Onboarding";
import { Arrival } from "../src/JourneyLine";
import React, { useEffect, useMemo, useState } from "react";
import {
  Text,
  ScrollView,
  View,
  useColorScheme,
  BackHandler,
  AppState,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { MemoryScreen } from "../src/MemoryScreen";
import { useSQLiteContext } from "expo-sqlite";
import {
  MapPin,
  Bookmark,
  Trash2,
  FolderPlus,
  Image as Picture,
  ChevronRight,
} from "lucide-react-native";
import { MembershipSheet, Library, Albums, all } from "../src/Library";
import { Discover } from "../src/Discover";
import {
  Action,
  Header,
  IconButton,
  Sheet,
  Feedback,
  feedback,
  toast,
  Card,
  Empty,
} from "../src/kit";
import { Dock } from "../src/Dock";
import Editor, { blank, type Draft } from "../src/Editor";

import { Atlas, PlaceSearch } from "../src/maps";
import { Page, Theme, dark, light, B, T } from "../src/ui";
import {
  shouldShowWelcome,
  snapshot,
  repository,
  type Memory,
  type Point,
} from "../src/store";
import { Settings, cleanup } from "../src/portable";
export default function Trail() {
  const [arrived, arrive] = useState(false);
  const [organizing, organize] = useState<Memory>();
  const [homeCategory, browse] = useState("");
  const [found, find] = useState<Point>();
  const db = useSQLiteContext(),
    repo = useMemo(() => repository(db), [db]);
  const [{ archive: data, savedDraft, savedJourney }, update] = useState(() =>
      snapshot(repo),
    ),
    { places, collections, memories } = data;
  const [firstVisit] = useState(() => shouldShowWelcome(repo));
  React.useLayoutEffect(() => {
    if (!repo.get("welcomeSeen")) repo.set("welcomeSeen", "1");
  }, [repo]);
  const [trailId, setTrailId] = useState<string | null>(null);
  const [tab, go] = useState(0),
    [detail, open] = useState(""),
    [draft, edit] = useState<Draft | undefined>(() =>
      firstVisit ? { m: blank(), onboarding: true } : undefined,
    );
  const [filters, apply] = useState(all),
    [actions, menu] = useState(false),
    [grid, layout] = useState(true),
    [old, sort] = useState(false);
  const album = filters.album;
  const system = useColorScheme(),
    mode = repo.get("mode") || "System",
    t = (mode === "System" ? system === "dark" : mode === "Dark")
      ? dark
      : light;
  const byId = new Map(places.map((x) => [x.id, x]));
  const m = memories.find((x) => x.id === detail),
    place = (v: Memory) => (v.place ? byId.get(v.place) : undefined),
    p = m && place(m);
  const title = (v: Memory) => v.title || place(v)?.name || v.category;
  const a = collections.find((x) => x.id === album);
  const name = repo.get("name");

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  const refresh = () => update(snapshot(repo));
  useEffect(() => {
    if (!draft) cleanup(data.memories, savedDraft, savedJourney);
  }, [draft, data, savedDraft, savedJourney]);
  useEffect(() => {
    if (draft) return;
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (detail) {
        open("");
        return true;
      }
      if (tab === 1 && trailId !== null) {
        setTrailId(null);
        return true;
      }
      if (tab) {
        go(0);
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [draft, detail, tab, trailId]);
  function start(x?: Memory, location?: Point) {
    const saved = repo.draft();
    if (saved) {
      feedback("Resume your draft?", "One draft is saved on this device.", [
        { text: "Cancel" },
        { text: "Resume", onPress: () => edit(JSON.parse(saved)) },
        {
          text: "Discard draft",
          style: "destructive",
          onPress: () => {
            repo.clear();
            start(x, location);
          },
        },
      ]);
      return;
    }
    edit({
      m: x || { ...blank(), albums: a && tab === 3 ? [a.id] : [] },
      p: x ? place(x) : location,
    });
  }
  function pickAlbum(id: string) {
    apply({ ...all, album: id });
    go(3);
  }
  const albums = (
    <Albums collections={collections} memories={memories} pick={pickAlbum} />
  );
  const card = (m: Memory) => (
    <Card key={m.id} m={m} title={title(m)} on={() => open(m.id)} />
  );
  const validCategory = memories.some((x) => x.category === homeCategory)
    ? homeCategory
    : "";
  const [day, setDay] = useState(() => localDay());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function sync() {
      clearTimeout(timer);
      const now = new Date();
      setDay(localDay(now));
      timer = setTimeout(
        sync,
        new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + 1,
        ).getTime() -
          now.getTime() +
          100,
      );
    }
    sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  const highlight = useMemo(
    () =>
      dailyHighlight(
        memories,
        places,
        day,
        repo.get("dailyPick"),
        JSON.parse(repo.get("recentViews") || "{}"),
      ),
    [memories, places, day, repo],
  );
  useEffect(() => {
    if (highlight)
      repo.set("dailyPick", [day, highlight.id, highlight.label].join("|"));
  }, [repo, day, highlight]);
  useEffect(() => {
    if (!detail) return;
    const views: Record<string, string> = JSON.parse(
      repo.get("recentViews") || "{}",
    );
    const today = localDay();
    views[detail] = today;
    for (const id in views)
      if (Date.parse(today) - Date.parse(views[id]) >= 14 * 86400000)
        delete views[id];
    repo.set("recentViews", JSON.stringify(views));
  }, [repo, detail]);
  const latest = memories
    .filter((x) => !validCategory || x.category === validCategory)
    .sort((l, r) => r.created - l.created);
  const rows = homePlaces(places, latest, validCategory);
  const pins = rows.filter((r) => r.place.lat !== null && r.place.lon !== null);
  const showPlace = (x?: Point) => {
    find(x);
    go(1);
  };
  const greeting = (
    <>
      {arrived && <Arrival />}
      {!!name && (
        <T muted size={15}>
          Hello, {name}
        </T>
      )}
      <Text
        style={{
          fontSize: 24,
          lineHeight: 31,
          fontWeight: "700",
          letterSpacing: -0.7,
          color: t.ink,
        }}
      >
        Your life,{" "}
        <Text style={{ color: t.dark ? t.ink : "#2163C9" }}>explored.</Text>
      </Text>
    </>
  );
  return (
    <Theme.Provider value={t}>
      <StatusBar style={t.dark ? "light" : "dark"} />
      {draft ? (
        draft.replay || draft.onboarding ? (
          <Onboarding
            repo={repo}
            start={draft}
            exit={() => {
              edit(undefined);
              refresh();
              open("");
              go(0);
              arrive(true);
            }}
          />
        ) : (
          <Editor
            repo={repo}
            start={draft}
            exit={() => {
              edit(undefined);
              refresh();
              open("");
              go(0);
            }}
          />
        )
      ) : m ? (
        <>
          <MemoryScreen
            key={m.id}
            m={m}
            p={p}
            title={title(m)}
            history={memories.filter(
              (v) => p && v.place === p.id && v.id !== m.id,
            )}
            open={open}
            edit={() => start(m)}
            more={() => menu(true)}
            visit={() => start(undefined, p)}
            bookmark={(x) => {
              repo.bookmark(x, !x.saved);
              refresh();
            }}
          />
          {actions && (
            <Sheet title="Memory actions" close={() => menu(false)}>
              <Action
                icon={FolderPlus}
                label="Manage collections"
                on={() => {
                  menu(false);
                  organize(m);
                }}
              />
              {collections
                .filter((c) => m.albums.includes(c.id))
                .map((c) => (
                  <Action
                    key={c.id}
                    icon={Picture}
                    label={"Use as cover · " + c.name}
                    on={() => {
                      repo.album({ ...c, cover: m.id });
                      menu(false);
                      refresh();
                      toast("Cover updated");
                    }}
                  />
                ))}
              <Action
                icon={Trash2}
                danger
                label="Delete memory"
                on={() => {
                  menu(false);
                  feedback(
                    "Delete this memory?",
                    "Its photos will also be removed.",
                    [
                      { text: "Cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () => {
                          repo.remove(m.id);
                          refresh();
                          open("");
                          toast("Memory deleted", "info");
                        },
                      },
                    ],
                  );
                }}
              />
            </Sheet>
          )}
        </>
      ) : (
        <>
          {tab === 1 ? (
            <Discover
              trailId={trailId}
              setTrailId={setTrailId}
              {...{ repo, data, refresh, found, find, open, title }}
              add={(p) => start(undefined, p)}
            />
          ) : (
            <Page
              key={tab}
              sky={
                tab === 0 && highlight ? (
                  <TrailHighlight
                    {...highlight}
                    onPress={() => {
                      find(undefined);
                      setTrailId(highlight.id);
                      go(1);
                    }}
                  >
                    <View
                      style={{ gap: 5, paddingHorizontal: 18, paddingTop: 18 }}
                    >
                      {greeting}
                    </View>
                  </TrailHighlight>
                ) : undefined
              }
            >
              {tab === 0 && (
                <>
                  {!highlight && <View style={{ gap: 5 }}>{greeting}</View>}
                  <PlaceSearch
                    places={places}
                    pin={(x) => {
                      if (x) {
                        find(x);

                        go(1);
                      }
                    }}
                  />
                  {!!memories.length && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={{ marginVertical: -6 }}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {["", ...new Set(memories.map((v) => v.category))].map(
                        (c) => (
                          <B
                            key={c}
                            compact
                            active={validCategory === c}
                            on={() => browse(c)}
                          >
                            {c || "All"}
                          </B>
                        ),
                      )}
                    </ScrollView>
                  )}
                  {!latest.length ? (
                    <Empty
                      title="What would you like to remember?"
                      detail="Start with a photo, a place or a few words."
                    >
                      <B active on={() => start()}>
                        {savedDraft ? "Resume draft" : "Add a memory"}
                      </B>
                    </Empty>
                  ) : (
                    <>
                      <Header title="Recent">
                        <IconButton
                          icon={ChevronRight}
                          label="Open archive"
                          on={() => {
                            apply({ ...all, cat: validCategory });
                            go(3);
                          }}
                        />
                      </Header>
                      {card(latest[0])}
                      {latest.slice(1, 3).map((m) => (
                        <Card
                          key={m.id}
                          list
                          m={m}
                          title={title(m)}
                          on={() => open(m.id)}
                        />
                      ))}
                      {!!savedDraft && <B on={() => start()}>Resume draft</B>}
                    </>
                  )}
                  {!!collections.length && (
                    <>
                      <T size={21}>Collections</T>
                      {albums}
                    </>
                  )}
                  {!!rows.length && (
                    <View style={{ gap: 8 }}>
                      <Header title="Your places">
                        <IconButton
                          icon={ChevronRight}
                          label="Open full map"
                          on={() => showPlace()}
                        />
                      </Header>
                      {!!pins.length && (
                        <Atlas
                          preview
                          key={
                            validCategory +
                            pins.map((r) => r.place.id).join(",")
                          }
                          memories={latest}
                          points={pins.map((r) => r.place)}
                          visits={Object.fromEntries(
                            pins.map((r) => [r.place.id, r.category]),
                          )}
                          select={showPlace}
                          drop={() => showPlace()}
                        />
                      )}
                      <View>
                        {rows.slice(0, 3).map(({ place: x, count }) => (
                          <Action
                            key={x.id}
                            icon={count ? MapPin : Bookmark}
                            label={x.name}
                            detail={[
                              x.city,
                              count
                                ? count + (count === 1 ? " visit" : " visits")
                                : "Saved",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                            on={() => showPlace(x)}
                          />
                        ))}
                      </View>
                    </View>
                  )}
                  {latest.length > 3 && (
                    <>
                      <T size={21}>A little further back</T>
                      {card(latest[latest.length - 1])}
                    </>
                  )}
                </>
              )}
              {tab === 3 && (
                <Library
                  organize={organize}
                  {...{
                    repo,
                    data,
                    refresh,
                    open,
                    title,
                    grid,
                    layout,
                    old,
                    sort,
                    filters,
                    apply,
                  }}
                  add={() => start()}
                />
              )}
              {tab === 4 && (
                <>
                  <T size={26}>{name || "You"}</T>
                  <View style={{ gap: 5 }}>
                    <T muted>
                      {memories.length} experiences · {places.length} places
                    </T>
                    <T>
                      {collections.length} collections ·{" "}
                      {new Set(places.map((x) => x.city).filter(Boolean)).size}{" "}
                      known cities
                    </T>
                  </View>
                  <Settings
                    replay={() => edit({ m: blank(), replay: true })}
                    {...{ repo, refresh, mode }}
                  />
                </>
              )}
            </Page>
          )}
          <Dock
            hidden={tab === 1 && trailId !== null}
            tab={tab}
            on={(i) => (i === 2 ? start() : go(i))}
          />
        </>
      )}
      {organizing && (
        <MembershipSheet
          memory={organizing}
          collections={collections}
          repo={repo}
          refresh={refresh}
          close={() => organize(undefined)}
        />
      )}
      <Feedback />
    </Theme.Provider>
  );
}
