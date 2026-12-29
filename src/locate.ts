import * as Location from "expo-location";
import { Linking } from "react-native";
import { feedback, toast } from "./kit";
import type { Coord } from "./provider";
export async function locate() {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      const ok = await new Promise<boolean>((resolve) =>
        feedback(
          "Use your location?",
          "Trail uses GPS only on request. Nearby searches share your coordinates with Geoapify.",
          [
            { text: "Not now", style: "cancel", onPress: () => resolve(false) },
            { text: "Continue", onPress: () => resolve(true) },
          ],
        ),
      );
      if (!ok) return;
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (!permission.granted) {
      feedback("Location is off", "You can still search or place a pin.", [
        { text: "Close" },
        { text: "Settings", onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    toast("Finding your location…", "info");
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return [coords.longitude, coords.latitude] as Coord;
  } catch {
    toast("Location unavailable. Check GPS and try again.", "error");
  }
}
