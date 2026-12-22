import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, type ComponentProps } from 'react';
import { Pressable, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CalculatorLoader } from '@/components/skeleton';
import { HOME } from '@/components/role-options';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usePreferences, useTr } from '@/lib/preferences';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName, active: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Ionicons name={focused ? active : name} size={24} color={color as string} />;
  };
}

function HeaderActions() {
  const t = useTheme();
  const tr = useTr();
  const actions: { icon: IconName; label: string; href: '/history' | '/settings' }[] = [
    { icon: 'time-outline', label: tr('Saved', 'Mga na-save'), href: '/history' },
    { icon: 'settings-outline', label: 'Settings', href: '/settings' },
  ];
  return (
    <View style={{ flexDirection: 'row', paddingRight: 4 }}>
      {actions.map((a) => (
        <Pressable
          key={a.href}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={() => router.push(a.href)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={a.icon} size={23} color={t.panelText} />
        </Pressable>
      ))}
    </View>
  );
}

/** The first calculator is chosen once per launch. After that, people go where they tap. */
let openedHome = false;

export default function TabsLayout() {
  const { role } = usePreferences();
  useEffect(() => {
    if (openedHome) return;
    openedHome = true;
    const home = HOME[role ?? 'other'];
    if (home !== '/') router.replace(home);
  }, [role]);
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const tr = useTr();
  return (
    <Tabs
      screenLayout={({ children }) => <CalculatorLoader>{children}</CalculatorLoader>}
      screenOptions={{
        headerStyle: { backgroundColor: t.panel },
        // Ends in the panel colour, so the header and the result look like one piece.
        headerBackground: () => (
          <View style={{ flex: 1, backgroundColor: t.panel, backgroundImage: t.headerGradient }} />
        ),
        headerTintColor: t.panelText,
        headerTitleStyle: { fontFamily: Fonts.bold, fontSize: 20 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.textSecondary,
        tabBarStyle: {
          backgroundColor: t.card,
          borderTopColor: t.border,
          height: 66 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
        tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: 12, lineHeight: 16 },
        tabBarLabelPosition: 'below-icon',
        // The bar has a fixed height, so its labels stay the same size with large system text.
        tabBarAllowFontScaling: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'CalcuPaytor', tabBarLabel: tr('Salary', 'Sahod'), tabBarIcon: tabIcon('wallet-outline', 'wallet') }}
      />
      <Tabs.Screen
        name="freelance"
        options={{ title: 'Freelance', tabBarIcon: tabIcon('laptop-outline', 'laptop') }}
      />
      <Tabs.Screen
        name="thirteenth"
        options={{ title: tr('13th month', '13th month'), tabBarIcon: tabIcon('gift-outline', 'gift') }}
      />
      <Tabs.Screen
        name="payroll"
        options={{ title: 'Payroll', tabBarIcon: tabIcon('people-outline', 'people') }}
      />
    </Tabs>
  );
}
