import React from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Path,
  G,
  Defs,
  RadialGradient,
  LinearGradient as Fill,
  Stop,
} from "react-native-svg";
import { readable } from "./calendar";
import { skyTop, useT } from "./ui";

export function TrailHighlight({
  children,
  label,
  date,
  subject,
  levels,
  onPress,
}: {
  children: React.ReactNode;
  label: string;
  date: string;
  subject: string;
  levels: number[];
  onPress: () => void;
}) {
  const { dark, bg } = useT();
  const ink = dark ? "#F5F8FF" : "#142339";
  const accent = dark ? "#98DDFF" : "#245DAA";
  const cloud = dark ? "#ADB9F4" : "#FFFFFF";
  const points = levels.map((level, i) => ({
    x: levels.length === 1 ? 180 : 42 + (276 * i) / (levels.length - 1),
    y: 8 + (level - 24) * 0.33,
  }));
  const end = points[points.length - 1];
  const line = points.reduce((path, p, i) => {
    const prev = points[i - 1] ?? { x: -12, y: 42 };
    const dx = (p.x - prev.x) / 3;
    return (
      path +
      " C" +
      (prev.x + dx) +
      " " +
      prev.y +
      " " +
      (p.x - dx) +
      " " +
      p.y +
      " " +
      p.x +
      " " +
      p.y
    );
  }, "M-12 42");
  const caption = label + " · " + readable(date).toUpperCase();
  return (
    <LinearGradient
      colors={
        dark
          ? [skyTop(true), "#202D49", "#51465D", bg]
          : [skyTop(false), "#CDEAFE", "#FFEDCC", bg]
      }
      locations={[0, 0.44, 0.76, 1]}
    >
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 390 280"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id="halo">
            <Stop
              offset="0"
              stopColor={dark ? "#CEDAFF" : "#FFF7C9"}
              stopOpacity=".85"
            />
            <Stop
              offset="1"
              stopColor={dark ? "#CEDAFF" : "#FFF7C9"}
              stopOpacity="0"
            />
          </RadialGradient>
          <Fill id="mist" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop
              offset="0"
              stopColor={cloud}
              stopOpacity={dark ? 0.28 : 0.93}
            />
            <Stop offset="1" stopColor={cloud} stopOpacity="0" />
          </Fill>
        </Defs>
        <Circle cx={326} cy={97} r={91} fill="url(#halo)" />
        {dark ? (
          <G fill="#FFF7E4">
            <Path d="M328 78 A20 20 0 1 0 345 107 A21 21 0 0 1 328 78" />
            {[
              [183, 48],
              [255, 72],
              [296, 41],
              [214, 122],
              [368, 67],
              [121, 124],
              [275, 103],
            ].map(([cx, cy]) => (
              <Circle key={cx} cx={cx} cy={cy} r={1.3} />
            ))}
          </G>
        ) : (
          <Circle cx={326} cy={97} r={22} fill="#FFFFED" opacity={0.88} />
        )}
        <G fill="url(#mist)">
          <Path d="M246 112 Q255 103 266 105 Q274 86 291 93 Q303 95 306 104 Q321 100 329 113 Q345 110 354 121 L245 126Z" />
          <Path d="M-10 132 Q5 117 21 122 Q41 100 59 119 Q68 117 74 126 Q92 125 105 139 L-10 150Z" />
          <Path d="M275 185 Q281 163 303 167 C304 148 322 137 339 144 C351 112 386 118 400 136 V222 H271Z" />
          <Path d="M-20 165 Q5 148 28 167 Q52 163 60 186 C86 170 105 184 118 203 Q147 198 157 218 H-20Z" />
          <Path d="M-10 189 Q22 169 44 198 Q66 193 84 213 Q113 211 129 231 L-10 264Z M241 224 Q250 193 285 202 Q308 170 337 185 Q364 147 400 170 V260 H241Z" />
        </G>
      </Svg>
      {children}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={caption + ", " + subject}
        accessibilityHint="Open this stop in Trail"
        onPress={onPress}
        style={({ pressed }) => ({
          opacity: pressed ? 0.82 : 1,
          paddingHorizontal: 24,
          paddingTop: 34,
          paddingBottom: 68,
          alignItems: "center",
          gap: 3,
        })}
      >
        <Text style={{ color: ink, fontSize: 13, textAlign: "center" }}>
          {caption}
        </Text>
        <Text
          numberOfLines={2}
          style={{
            color: ink,
            fontWeight: "700",
            fontSize: 25,
            letterSpacing: -0.6,
            textAlign: "center",
          }}
        >
          {subject}
        </Text>
        <Svg
          pointerEvents="none"
          width="100%"
          height={54}
          style={{ position: "absolute", bottom: 4, left: 0, right: 0 }}
          viewBox="0 0 360 54"
          preserveAspectRatio="none"
        >
          <Path
            d={line}
            fill="none"
            stroke={accent}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Circle cx={end.x} cy={end.y} r={10} fill={accent} opacity={0.18} />
          {points.map((p, i) => (
            <Circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={p === end ? 5 : 3.5}
              fill={p === end ? accent : "white"}
              stroke={p === end ? "white" : accent}
              strokeWidth={2}
            />
          ))}
        </Svg>
      </Pressable>
    </LinearGradient>
  );
}
