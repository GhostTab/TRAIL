import { Suspense } from "react";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";
import { initializeTrail } from "../src/store";
import { light, dark } from "../src/ui";
SplashScreen.preventAutoHideAsync().catch(() => {});
export default function Layout() {
  const backgroundColor = useColorScheme() === "dark" ? dark.bg : light.bg;
  return (
    <Suspense fallback={null}>
      <SQLiteProvider
        databaseName="trail.db"
        useSuspense
        onInit={initializeTrail}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor },
          }}
        />
      </SQLiteProvider>
    </Suspense>
  );
}
