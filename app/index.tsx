import { journeySchema } from "../src/journey";
import { localDay } from "../src/trailStops";
import Home from "../src/Home";
import * as SplashScreen from "expo-splash-screen";
import Onboarding from "../src/Onboarding";

import React, { useEffect, useMemo, useState } from "react";
import { LibraryBackEdge } from "../src/LibraryBackEdge";
import { View, useColorScheme, BackHandler, AppState } from "react-native";
import { StatusBar } from "expo-status-bar";
import { DetailMap } from "../src/DetailMap";
import { MemoryScreen } from "../src/MemoryScreen";
import { useSQLiteContext } from "expo-sqlite";
import {
  Pencil,
  Trash2,
  FolderPlus,
  Image as Picture,
} from "lucide-react-native";
import { createLibrarySession, detailHistory } from "../src/libraryHistory";
import { Profile } from "../src/Profile";
import { Library } from "../src/MemoryLibrary";
import { MembershipSheet, all } from "../src/Library";
import { Discover } from "../src/Discover";
import { Action, Sheet, Feedback, feedback, toast } from "../src/kit";
import { Dock } from "../src/Dock";
import Editor, { blank, type Draft } from "../src/Editor";

import { Theme, dark, light } from "../src/ui";
import {
  shouldShowWelcome,
  snapshot,
  repository,
  type Memory,
  type Point,
} from "../src/store";
import { cleanup } from "../src/portable";
export default function Trail() {
  const [fresh, markSaved] = useState<string>();
  const [homeStarted, startHome] = useState(false);
  const [organizing, organize] = useState<Memory>();

  const [detailMap, showDetailMap] = useState<{ point?: Point }>();
  const [favoriteRevision, syncFavorites] = useState(0);
  const [found, find] = useState<Point>();
  const db = useSQLiteContext(),
    repo = useMemo(() => repository(db), [db]);
  const [{ archive: data, savedDraft, savedJourney }, update] = useState(() =>
      snapshot(repo),
    ),
    { places, collections, memories } = data;
  const [firstVisit] = useState(() => {
    if (shouldShowWelcome(repo)) return true;
    if (repo.get("done") || !savedJourney) return false;
    try {
      return journeySchema.safeParse(JSON.parse(savedJourney)).success;
    } catch {
      return false;
    }
  });
  React.useLayoutEffect(() => {
    if (!repo.get("welcomeSeen")) repo.set("welcomeSeen", "1");
  }, [repo]);
  const [tab, go] = useState(0),
    [details, setDetails] = useState<string[]>([]),
    [draft, edit] = useState<Draft | undefined>(() =>
      firstVisit ? { m: blank(), onboarding: true } : undefined,
    );
  const [filters, apply] = useState(all),
    [actions, menu] = useState(false),
    [librarySession] = useState(createLibrarySession),
    [old, sort] = useState(false);

  const libraryBack = React.useRef<() => boolean>(null);
  const detail = details[details.length - 1] || "";
  const open = React.useCallback((id: string) => {
    showDetailMap(undefined);
    setDetails((ids) => detailHistory(ids, id));
  }, []);
  const backInMemories = React.useCallback(() => {
    if (detail) {
      open("");
      return true;
    }
    return libraryBack.current?.() ?? false;
  }, [detail, open]);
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
      if (tab === 3 && backInMemories()) return true;
      if (detail) {
        open("");
        return true;
      }
      if (tab) {
        go(0);
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [draft, detail, tab, open, backInMemories]);
  function start(x?: Memory, location?: Point, seed?: Partial<Memory>) {
    const saved = repo.draft();
    if (saved) {
      feedback("Resume your draft?", "One draft is saved on this device.", [
        { text: "Cancel" },
        {
          text: "Resume",
          onPress: () => edit({ ...JSON.parse(saved), resumed: true }),
        },
        {
          text: "Discard draft and start new",
          style: "destructive",
          onPress: () => {
            repo.clear();
            start(x, location, seed);
          },
        },
      ]);
      return;
    }
    edit({
      m: x || {
        ...blank(),
        ...seed,
        date: seed?.date || localDay(),
        albums: a && tab === 3 ? [a.id] : [],
      },
      p: x ? place(x) : location,
    });
  }
  const [hour, setHour] = useState(() => new Date().getHours());
  const [day, setDay] = useState(() => localDay());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function sync() {
      clearTimeout(timer);
      const now = new Date();
      setDay(localDay(now));
      setHour(now.getHours());
      timer = setTimeout(
        sync,
        new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          now.getHours() + 1,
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
  const homeActive = !draft && !m && tab === 0;
  function finishEditing() {
    const next = snapshot(repo);
    if (
      draft &&
      next.archive.memories.some((v) => v.id === draft.m.id) &&
      !memories.some((v) => v.id === draft.m.id)
    )
      markSaved(draft.m.id);
    edit(undefined);
    update(next);
    if (tab === 3) {
      setDetails((ids) =>
        ids.filter((id) => next.archive.memories.some((m) => m.id === id)),
      );
    }
  }
  return (
    <Theme.Provider value={t}>
      <StatusBar style={t.dark ? "light" : "dark"} />
      {(!firstVisit || homeStarted || homeActive) && (
        <View
          pointerEvents={homeActive ? "auto" : "none"}
          accessibilityElementsHidden={!homeActive}
          importantForAccessibility={
            homeActive ? "auto" : "no-hide-descendants"
          }
          style={{
            position: "absolute",
            inset: 0,
            opacity: homeActive ? 1 : 0,
          }}
        >
          <Home
            active={homeActive}
            repo={repo}
            memories={memories}
            places={places}
            name={name}
            day={day}
            hour={hour}
            fresh={fresh}
            draft={!!savedDraft}
            open={open}
            add={(category = "Place", date = "") =>
              start(undefined, undefined, { category, date })
            }
          />
        </View>
      )}

      {tab === 1 && (
        <View
          pointerEvents={m || draft ? "none" : "auto"}
          accessibilityElementsHidden={!!m || !!draft}
          importantForAccessibility={
            m || draft ? "no-hide-descendants" : "auto"
          }
          style={{
            position: "absolute",
            inset: 0,
            opacity: m || draft ? 0 : 1,
          }}
        >
          <Discover
            hidden={!!m || !!draft}
            {...{ repo, data, refresh, found, find, open, title }}
            add={(p) => start(undefined, p)}
          />
        </View>
      )}
      {tab === 3 && !draft && (
        <View
          pointerEvents={m ? "none" : "auto"}
          accessibilityElementsHidden={!!m}
          importantForAccessibility={m ? "no-hide-descendants" : "auto"}
          style={{ position: "absolute", inset: 0, opacity: m ? 0 : 1 }}
        >
          <Library
            key={favoriteRevision}
            detailVisible={!!m}
            session={librarySession}
            backRef={libraryBack}
            editMemory={(memory) => start(memory)}
            {...{
              repo,
              data,
              refresh,
              open,
              title,
              old,
              sort,
              filters,
              apply,
            }}
            add={(date) =>
              start(undefined, undefined, date ? { date } : undefined)
            }
          />
        </View>
      )}
      {draft ? (
        draft.replay || draft.onboarding ? (
          <Onboarding
            repo={repo}
            start={draft}
            exit={() => {
              startHome(true);
              finishEditing();
            }}
          />
        ) : (
          <Editor repo={repo} start={draft} exit={finishEditing} />
        )
      ) : m ? (
        <>
          <MemoryScreen
            key={m.id}
            m={m}
            p={p}
            repo={repo}
            collections={collections}
            onMap={(point) => showDetailMap({ point })}
            onFavorite={() => {
              if (tab === 3) syncFavorites((n) => n + 1);
              refresh();
            }}
            history={memories.filter(
              (v) => p && v.place === p.id && v.id !== m.id,
            )}
            open={open}
            more={() => menu(true)}
            visit={() => start(undefined, p)}
            bookmark={(x) => {
              repo.bookmark(x, !x.saved);
              refresh();
            }}
          />
          {detailMap && (
            <DetailMap
              {...{ data, repo, refresh, title, open }}
              point={detailMap.point}
              find={(point) => showDetailMap({ point })}
              close={() => showDetailMap(undefined)}
              add={(point) => {
                showDetailMap(undefined);
                start(undefined, point);
              }}
            />
          )}
          {actions && (
            <Sheet title="Memory actions" close={() => menu(false)} flushBottom>
              <Action
                icon={Pencil}
                label="Edit memory"
                on={() => {
                  menu(false);
                  start(m);
                }}
              />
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
          {tab === 4 ? (
            <Profile
              data={data}
              repo={repo}
              name={name}
              mode={mode}
              refresh={refresh}
              open={open}
              add={() => start()}
              replay={() => edit({ m: blank(), replay: true })}
            />
          ) : null}
          <Dock
            tab={tab}
            on={(i) => {
              if (i !== 2) return go(i);
              if (tab !== 1) return start();
              start(undefined, found);
            }}
          />
        </>
      )}

      {tab !== 3 && !draft && !!m && !detailMap && (
        <LibraryBackEdge back={backInMemories} />
      )}
      {tab === 3 &&
        !detailMap &&
        !draft &&
        (!!detail || librarySession.nested || !!filters.album) && (
          <LibraryBackEdge back={backInMemories} />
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
