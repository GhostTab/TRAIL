# Trail · Your life, explored.

On this configured Windows workspace, run `.\start-trail.cmd` from PowerShell. The launcher sets local tool paths for this session and starts Expo Go using ngrok. Run `.\start-trail.cmd --check` to verify the tools without starting a server.

Trail is a private experience archive for Android and iOS. One place can have many independent memories. No account, hosted database, background location or paid service is required.

## Development

Use Node 22.22 or a compatible newer LTS with npm. Expo 58.1.5 supplies the native compatibility list for React Native 0.88.2 and React 19.3.
Open the project with Expo Go supporting SDK 58. Connect your phone to the same Wi-Fi as this computer. For a fresh checkout run npm ci, then start the LAN server.

```
npx expo start --go --lan
```

Scan the terminal QR code using Expo Go on Android or Camera on iPhone. Windows Firewall must allow Node on the private LAN. No native build is needed. 
 Set EXPO_PUBLIC_GEOAPIFY_API_KEY in .env and restart Metro for live search. The variable is extractable from the client. Keep .env out of source control. For public distribution use a rate-limited proxy with a server-side key, monitoring and abuse controls. Recheck provider terms, quota and attribution before release. No proxy is deployed.

## Checks

```powershell
npm.cmd run check
npm.cmd run lint
npm.cmd test
node --env-file=.env --experimental-strip-types tests/live.ts

```

Unit tests use Node SQLite through a small synchronous adapter. Network fixtures live only in tests. The separate smoke command spends five autocomplete requests with a configured key, covering Tacloban, Cebu, Manila, Tokyo and Lisbon. It skips without a key.

Test on a fresh Android install and repeat separately on iOS.

1. Skip onboarding, restart and add a memory with no location or date. Repeat onboarding on a fresh Expo Go project storage, choose interests, add a photo and verify it after restart.
2. Add two visits to the same saved place with year and month precision. Check the single pin, history, category filters, cluster zoom, gesture handling, GPS denial, recenter, nearby, reverse, manual pin and worldwide search. Try airplane mode, an invalid key and quota failures.
3. Edit a visit, reorder photos, remove a photo, save a draft and resume. Create a collection in Archive, add members in Edit, choose a cover on detail and remove the collection. Confirm the visits remain.
4. Share a keepsake to a private destination. Check the image, title and privacy toggles. Export a backup, import into a clean installation twice, compare notes and photos, then delete one visit and verify the other remains.
5. Check voice navigation, large text, reduced motion, both appearance modes, safe areas, keyboard, Android hardware Back, iOS blur and small-screen map scrolling. Profile on a low-end Android device.

## Implementation

- app/index.tsx holds tab selection, filters, archive, details and visit history. Editor handles onboarding and quick capture. Dates use local calendar values. Empty dates remain unknown. A manually named place can have no coordinates.
- src/ui.tsx defines the color tokens. Light mist #EFF4F6 and deep slate #091920 pair with teal #006F74. Use system typography, 16 point body text, 20 point margins, 48 point controls and 26 point corners. iOS uses native blur on floating surfaces. Android uses an opaque fallback pending device profiling.
- src/store.ts enables WAL and foreign keys on every open. Version 2 adds place bookmarks, addresses and categories. Version 1 creates the archive in a transaction. To upgrade, add a forward migration gated by PRAGMA user_version and update the upper version guard. Advance user_version inside the same transaction. Test upgrade, rollback, second open and restore on a disposable copy. Never reset a user's database.
- The settings table holds local profile, onboarding and appearance values. Drafts are explicit and limited to one. Durable photos use relative UUID filenames in the document directory. The app removes unreferenced Trail photo files after leaving the editor and opening the archive. Imported files are staged before committing database references.
- src/provider.ts centralizes Geoapify queries and in-memory caching. Native maps use react-native-maps 1.29.11 with the default Expo Go platform provider. Autocomplete waits 420 ms, cancels obsolete requests and uses location bias only after explicit GPS access.
- Search data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Search powered by [Geoapify](https://www.geoapify.com/), using open data including OpenStreetMap, OpenAddresses and GeoNames. See [storage guidance](https://www.geoapify.com/solutions/location-intelligence-for-place-search/), [pricing](https://www.geoapify.com/pricing/) and [terms](https://www.geoapify.com/terms-and-conditions/). The app keeps confirmed labels, city, coordinates, address, category, source, bookmark state and place ID. It does not retain response payloads.

## Portability and limits

In You choose Export backup and save the JSON to a private location. Version 1 contains experiences, places, collections, membership, ordered photo IDs and base64 files. Treat it as sensitive, unencrypted data with possible original image metadata. Profile, drafts and settings stay local. Use You → Import backup and choose a trusted file. Restore merges by UUID, keeping existing records. Conflicting image bytes abort import. To recover an older version of an edited record, restore into a fresh installation after securing a separate backup.

The JSON implementation is intended for small archives. Export limits total photo bytes to 15 MB and import limits JSON to 25 MB. Large archives need a streaming format. Archive filtering is in memory. Native rendering, permissions, storage, share sheet behavior, platform backups and hardware performance need device verification. The keepsake uses a shared card layout with category styling. Historical photo reconstruction, annual recaps, sync and shared archives are outside this MVP.
# TRAIL
