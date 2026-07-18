import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox } from "react-native";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { AuthProvider } from "@/src/auth/ctx";

LogBox.ignoreAllLogs(true);

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

const FONTSOURCE = 'https://cdn.jsdelivr.net/fontsource/fonts';

export default function RootLayout() {
  const [iconsLoaded, iconsError] = useIconFonts();
  const [appFontsLoaded] = useFonts({
    PlusJakartaSans_600SemiBold: `${FONTSOURCE}/plus-jakarta-sans@latest/latin-600-normal.ttf`,
    PlusJakartaSans_700Bold: `${FONTSOURCE}/plus-jakarta-sans@latest/latin-700-normal.ttf`,
    Manrope_400Regular: `${FONTSOURCE}/manrope@latest/latin-400-normal.ttf`,
    Manrope_500Medium: `${FONTSOURCE}/manrope@latest/latin-500-normal.ttf`,
    Manrope_700Bold: `${FONTSOURCE}/manrope@latest/latin-700-normal.ttf`,
  });

  const ready = (iconsLoaded || iconsError) && appFontsLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
