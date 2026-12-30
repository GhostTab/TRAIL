import React from "react";
import { View, Pressable, Text } from "react-native";
import { useT } from "./ui";
import { Thumbnail } from "./MemoryPins";
import { readable } from "./calendar";
import type { Memory, Point } from "./store";
export function Preview({
  memory,
  place,
  title,
  on,
}: {
  memory: Memory;
  place?: Point;
  title: string;
  on: () => void;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 7,
        opacity: pressed ? 0.62 : 1,
      })}
    >
      <Thumbnail key={memory.id} memory={memory} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{ color: t.link, fontSize: 12, fontWeight: "600" }}
        >
          {readable(memory.date) || "Undated"}
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: t.ink, fontSize: 16, fontWeight: "700" }}
        >
          {title}
        </Text>
        {place && (
          <Text numberOfLines={1} style={{ color: t.sub, fontSize: 13 }}>
            {place.name}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
