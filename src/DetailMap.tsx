import React from "react";
import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { Discover } from "./Discover";
import { LibraryBackEdge } from "./LibraryBackEdge";
import { B } from "./ui";
import type { Point } from "./store";

// Use the Map tab's screen with a separate selection, leaving the source
// camera and the journal scroll view mounted beneath this return route.
export function DetailMap({
  point,
  close,
  ...props
}: Omit<React.ComponentProps<typeof Discover>, "hidden" | "found"> & {
  point?: Point;
  close: () => void;
}) {
  const safe = useSafeAreaInsets(),
    reduce = useReducedMotion();
  return (
    <Modal
      visible
      statusBarTranslucent
      animationType={reduce ? "none" : "slide"}
      onRequestClose={close}
    >
      <Discover {...props} found={point} hidden={false} />
      <View
        style={{
          position: "absolute",
          alignSelf: "center",
          bottom: safe.bottom + 20,
        }}
      >
        <B active on={close}>
          Back to memory
        </B>
      </View>
      <LibraryBackEdge
        back={() => {
          close();
          return true;
        }}
      />
    </Modal>
  );
}
