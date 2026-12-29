import React, { useEffect, useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TrailMascot, expressions, type Expression } from "./TrailMascot";
import { B, T, Row, useT } from "./ui";

export default function MascotPreview({ close }: { close: () => void }) {
  const t = useT();
  const [expression, set] = useState<Expression>("idle");
  const [size, resize] = useState(136);
  const [overlay, compare] = useState(false);
  const [blink, trigger] = useState(0);
  const [typing, simulate] = useState(false);
  const [cursor, move] = useState(0);
  useEffect(() => {
    if (!typing) return;
    const timer = setInterval(
      () => move((x) => (x >= 1 ? -1 : x + 0.125)),
      180,
    );
    return () => clearInterval(timer);
  }, [typing]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <B on={close}>Close preview</B>
        <T>Animated / Original</T>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <TrailMascot
            size={size}
            expression={expression}
            isTyping={typing}
            gazeTarget={{ x: cursor, y: 1 }}
            blinkSignal={blink}
            still={overlay}
            autoBlink={!overlay}
            interactive={!overlay}
          />
          <Image
            style={{
              width: size,
              height: size,
              ...(overlay ? { position: "absolute", opacity: 0.5 } : {}),
            }}
            source={require("../assets/pin.png")}
          />
        </View>
        <Row>
          <B active={overlay} on={() => compare(!overlay)}>
            Overlay
          </B>
          {[72, 108, 136].map((v) => (
            <B key={v} active={size === v} on={() => resize(v)}>
              {String(v)}
            </B>
          ))}
        </Row>
        <Row>
          {expressions.map((value) => (
            <B
              key={value}
              active={value === expression}
              on={() => {
                simulate(false);
                set(value);
                if (value === "blinking") trigger((v) => v + 1);
              }}
            >
              {value}
            </B>
          ))}
        </Row>
        <Row>
          <B on={() => trigger((v) => v + 1)}>Blink</B>
          <B active={typing} on={() => simulate(!typing)}>
            Simulate typing
          </B>
          {[-1, 0, 1].map((x, i) => (
            <B
              key={x}
              on={() => {
                simulate(false);
                set("listening");
                move(x);
              }}
            >
              {["Left", "Center", "Right"][i]}
            </B>
          ))}
        </Row>
        <T>Tap, double tap or hold the animated mascot.</T>
      </ScrollView>
    </SafeAreaView>
  );
}
