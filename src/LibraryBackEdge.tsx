import React, { useMemo } from "react";
import { PanResponder, Platform, View } from "react-native";
export function LibraryBackEdge({ back }: { back: () => boolean }) {
  const gesture = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.dx > 9 && Math.abs(g.dy) < g.dx / 2,
        onPanResponderRelease: (_, g) => {
          if (g.dx > 60 && g.dx > Math.abs(g.dy) * 2) back();
        },
      }),
    [back],
  );
  if (Platform.OS !== "ios") return null;
  return (
    <View
      accessible={false}
      style={{ position: "absolute", left: 0, top: 60, bottom: 105, width: 14 }}
      {...gesture.panHandlers}
    />
  );
}
