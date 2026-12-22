import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk/700Bold';
import { HankenGrotesk_800ExtraBold } from '@expo-google-fonts/hanken-grotesk/800ExtraBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { LoadingScreen } from '@/components/loading-screen';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PreferencesProvider, usePreferences, useTr } from '@/lib/preferences';

SplashScreen.preventAutoHideAsync();

const hideSplash = () => SplashScreen.hide();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
    ...Ionicons.font,
  });
  const [opening, setOpening] = useState(true);
  const [finishOpening] = useState(() => () => setOpening(false));
  if (!loaded && !error) return null;
  return (
    <PreferencesProvider>
      <Navigator />
      {opening ? <LoadingScreen onReady={hideSplash} onDone={finishOpening} /> : null}
    </PreferencesProvider>
  );
}

function Navigator() {
  const { scheme } = usePreferences();
  const t = useTheme();
  const tr = useTr();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.panel },
          headerTintColor: t.panelText,
          headerTitleStyle: { fontFamily: Fonts.bold },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.background },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="history" options={{ title: tr('Saved', 'Mga na-save') }} />
        <Stack.Screen name="settings" options={{ title: tr('Settings', 'Settings') }} />
      </Stack>
    </ThemeProvider>
  );
}
