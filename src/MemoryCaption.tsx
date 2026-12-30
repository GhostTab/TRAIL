import React from "react";
import { Text, View } from "react-native";
import { MapPin } from "lucide-react-native";
import { useT } from "./ui";

export function MemoryCaption({
  title,
  location,
  overlay = false,
}: {
  title: string;
  location?: string;
  overlay?: boolean;
}) {
  const t = useT();
  const placeAsTitle = location === title;
  const pinColor = overlay ? "#D2EDFF" : t.link;
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {placeAsTitle && <MapPin size={16} color={pinColor} strokeWidth={2} />}
        <Text
          numberOfLines={overlay ? 2 : undefined}
          style={{
            flexShrink: 1,
            fontSize: overlay ? 18 : 16,
            lineHeight: overlay ? 23 : 21,
            fontWeight: "600",
            letterSpacing: -0.25,
            color: overlay ? "white" : t.ink,
          }}
        >
          {title}
        </Text>
      </View>
      {!!location && !placeAsTitle && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <MapPin size={14} color={pinColor} strokeWidth={2} />
          <Text
            numberOfLines={overlay ? 1 : 2}
            style={{
              flexShrink: 1,
              color: overlay ? "white" : t.sub,
              fontWeight: "500",
              fontSize: 13,
              lineHeight: 18,
            }}
          >
            {location}
          </Text>
        </View>
      )}
    </View>
  );
}
