import { AlbertSans_600SemiBold } from '@expo-google-fonts/albert-sans/600SemiBold';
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
import { TERMS_VERSION } from '@/lib/terms';

SplashScreen.preventAutoHideAsync();
// Our loading screen starts with the same picture, so fading between them would only show two logos.
SplashScreen.setOptions({ duration: 0, fade: false });

const hideSplash = () => SplashScreen.hide();

export default function RootLayout() {
  return (
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  );
}

function App() {
  const [loaded, error] = useFonts({
    AlbertSans_600SemiBold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
    ...Ionicons.font,
  });
  const ready = loaded || !!error;
  const accepted = usePreferences().acceptedTerms >= TERMS_VERSION;
  const [opening, setOpening] = useState(true);
  const [finishOpening] = useState(() => () => setOpening(false));
  return (
    <>
      <StatusBar style="light" />
      {ready ? <Navigator accepted={accepted} /> : null}
      {opening ? (
        <LoadingScreen ready={ready} toGetStarted={!accepted} onShown={hideSplash} onDone={finishOpening} />
      ) : null}
    </>
  );
}

function Navigator({ accepted }: { accepted: boolean }) {
  const { scheme } = usePreferences();
  const t = useTheme();
  const tr = useTr();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.panel },
          headerTintColor: t.panelText,
          headerTitleStyle: { fontFamily: Fonts.bold },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.background },
        }}>
        <Stack.Protected guard={!accepted}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={accepted}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="history" options={{ title: tr('Saved', 'Mga na-save') }} />
          <Stack.Screen name="settings" options={{ title: tr('Settings', 'Settings') }} />
          <Stack.Screen name="terms" options={{ title: 'Terms and conditions' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
