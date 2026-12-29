import { feedback, toast, Segments, Action, Sheet } from "./kit";
import {
  PlayCircle,
  UserRound,
  Compass,
  Download,
  Upload,
  Shield,
  Settings2,
} from "lucide-react-native";
import React, { useRef, useState } from "react";
import Welcome from "./Welcome";
import { View, Linking, Modal } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Documents from "expo-document-picker";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { Manifest, type Memory, type Point, type repository } from "./store";
import { Hero, B, T, Row, Field, photo, Glass } from "./ui";
import { Credit } from "./maps";
const MascotPreview = __DEV__
  ? React.lazy(() => import("./MascotPreview"))
  : null;
type Repo = ReturnType<typeof repository>;
export function cleanup(memories: Memory[], draft?: string, journey?: string) {
  try {
    const keep = new Set(
      memories
        .flatMap((m) => m.photos)
        .concat(journey ? JSON.parse(journey).m.photos : [])
        .concat(draft ? JSON.parse(draft).m.photos : []),
    );
    for (const f of Paths.document.list()) {
      const id = /^trail-([a-f0-9-]{36})\.jpg$/i.exec(f.name)?.[1];
      if (id && f instanceof File && !keep.has(id)) f.delete();
    }
  } catch {
    /* Retry on the next archive refresh. */
  }
}
async function backup(repo: Repo) {
  const file = new File(Paths.cache, "Trail-" + Date.now() + ".json");
  try {
    toast("Preparing archive…", "busy");
    const data = repo.read(),
      files: Record<string, string> = {};
    let bytes = 0;
    for (const k of data.memories.flatMap((x) => x.photos)) {
      const image = photo(k);
      if (!image.exists)
        throw Error(
          "A photo is missing. Remove its broken link or restore it before exporting.",
        );
      bytes += image.size;
      if (bytes > 15000000)
        throw Error("This version supports up to 15 MB of photos per backup.");
      files[k] = await image.base64();
    }
    file.create();
    file.write(JSON.stringify({ version: 1, ...data, files }));
    toast("Backup ready");
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
    });
  } catch (e) {
    feedback(
      "Backup failed",
      e instanceof Error ? e.message : "Check storage.",
    );
  } finally {
    if (file.exists) file.delete();
  }
}
async function restore(repo: Repo, refresh: () => void) {
  const added: File[] = [];
  try {
    const r = await Documents.getDocumentAsync({
      type: "application/json",
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    toast("Restoring archive…", "busy");
    const f = new File(r.assets[0].uri);
    if (f.size > 25000000) throw Error();
    const archive = Manifest.parse(JSON.parse(await f.text()));
    for (const k of new Set(archive.memories.flatMap((m) => m.photos))) {
      const image = photo(k);
      if (!archive.files[k]) throw Error();
      if (image.exists) {
        if ((await image.base64()) !== archive.files[k]) throw Error();
        continue;
      }
      image.create();
      added.push(image);
      image.write(archive.files[k], { encoding: "base64" });
    }
    repo.restore(archive);
  } catch {
    for (const f of added) if (f.exists) f.delete();
    feedback(
      "Could not restore",
      "Check the version, file integrity and free space. Import is limited to 25 MB.",
    );
    return;
  }
  refresh();
  feedback("Restore complete", "Existing records were kept.");
}
export function Settings({
  repo,
  refresh,
  mode,
  replay,
}: {
  replay: () => void;
  repo: Repo;
  refresh: () => void;
  mode: string;
}) {
  const [sheet, show] = useState("");
  const [name, set] = useState(repo.get("name"));
  return (
    <>
      <Segments
        items={["System", "Light", "Dark"].map((label) => ({ label }))}
        index={["System", "Light", "Dark"].indexOf(mode)}
        on={(i) => {
          repo.set("mode", ["System", "Light", "Dark"][i]);
          refresh();
        }}
      />
      <View>
        <Action
          icon={UserRound}
          label="Edit name"
          on={() => {
            set(repo.get("name"));
            show("Name");
          }}
        />
        <Action
          icon={PlayCircle}
          label="Preview splash screen"
          on={() => show("Splash")}
        />
        {sheet === "Splash" && (
          <Modal
            visible
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={() => show("")}
          >
            <Welcome launch preview next={() => show("")} />
          </Modal>
        )}
        {MascotPreview && (
          <>
            <Action
              icon={PlayCircle}
              label="Test mascot expressions"
              on={() => show("Mascot")}
            />
            {sheet === "Mascot" && (
              <Modal onRequestClose={() => show("")}>
                <React.Suspense fallback={null}>
                  <MascotPreview close={() => show("")} />
                </React.Suspense>
              </Modal>
            )}
          </>
        )}
        <Action icon={Compass} label="Revisit onboarding" on={replay} />
        <Action
          icon={Shield}
          label="Privacy & permissions"
          on={() => show("Privacy")}
        />
      </View>
      <T size={19}>Backup</T>
      <View>
        <Action
          icon={Upload}
          label="Export archive"
          on={() =>
            feedback(
              "Export private archive?",
              "The unencrypted file includes notes, places and original photos. Choose a trusted destination.",
              [
                { text: "Cancel" },
                { text: "Export", onPress: () => backup(repo) },
              ],
            )
          }
        />
        <Action
          icon={Download}
          label="Restore backup"
          on={() =>
            feedback("Merge a trusted backup?", "Existing records are kept.", [
              { text: "Cancel" },
              { text: "Choose file", onPress: () => restore(repo, refresh) },
            ])
          }
        />
      </View>
      {!!sheet && sheet !== "Splash" && sheet !== "Mascot" && (
        <Sheet title={sheet} close={() => show("")}>
          {sheet === "Name" ? (
            <>
              <Field label="Display name" value={name} set={set} />
              <B
                active
                on={() => {
                  repo.set("name", name.trim());
                  refresh();
                  show("");
                  toast("Name updated");
                }}
              >
                Save
              </B>
            </>
          ) : (
            <>
              <T>
                Memories stay on this device. GPS is optional. Geoapify receives
                search terms and coordinates for place lookups. The map requests
                tiles for the visible area.
              </T>
              <Action
                icon={Settings2}
                label="Device permissions"
                on={() => Linking.openSettings()}
              />
            </>
          )}
        </Sheet>
      )}
      <T size={20}>Trail · Your life, explored.</T>
      <T muted>Native maps · Geoapify place search</T>
      <Credit />
      <B on={() => Linking.openURL("https://www.openstreetmap.org/copyright")}>
        © OpenStreetMap contributors
      </B>
    </>
  );
}
export function Keepsake({ m, place }: { m: Memory; place?: Point }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null),
    [location, show] = useState(false),
    [people, include] = useState(false);
  const type =
    m.category === "Concert"
      ? "ADMIT ONE"
      : m.category === "Restaurant" || m.category === "Café"
        ? "AT THE TABLE"
        : m.category === "Landmark"
          ? "POSTCARD"
          : "MEMORY";
  async function share() {
    let uri = "";
    try {
      uri = await captureRef(ref, { format: "png", quality: 1 });
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        UTI: "public.png",
      });
    } catch {
      feedback("Unable to share this card");
    } finally {
      if (uri) releaseCapture(uri);
    }
  }
  return (
    <Glass>
      <T size={20}>Your keepsake</T>
      <View
        ref={ref}
        collapsable={false}
        style={{
          padding: 18,
          gap: 12,
          backgroundColor: "#191919",
          borderRadius: 22,
        }}
      >
        <T white size={13}>
          T R A I L / {type}
        </T>
        <Hero m={m} caption={m.title || m.category} />
        <View style={{ height: 1, backgroundColor: "#FFFFFF33" }} />
        {location && place && <T white>{place.name}</T>}
        {people && <T white>{m.companions}</T>}
        <T white size={13}>
          Your life, explored.
        </T>
      </View>
      <Row>
        {place && (
          <B active={location} on={() => show(!location)}>
            Include place
          </B>
        )}
        {!!m.companions && (
          <B active={people} on={() => include(!people)}>
            Include companions
          </B>
        )}
      </Row>
      <T muted>
        Check the title and photo for personal details before sharing.
      </T>
      <B active on={share}>
        Share PNG
      </B>
    </Glass>
  );
}
