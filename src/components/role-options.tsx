import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTr, type Role } from '@/lib/preferences';

type Tr = ReturnType<typeof useTr>;

/** The calculator that opens first for each kind of work. */
export const HOME = {
  employee: '/',
  freelancer: '/freelance',
  business: '/payroll',
  other: '/',
} as const satisfies Record<Role, string>;

export function roles(tr: Tr): {
  value: Role;
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  hint: string;
}[] {
  return [
    {
      value: 'employee',
      icon: 'briefcase',
      label: tr('Employee', 'Empleyado'),
      hint: tr('See your take-home pay', 'Tingnan ang maiuuwing sahod'),
    },
    {
      value: 'freelancer',
      icon: 'laptop',
      label: 'Freelancer',
      hint: tr('See your tax and contributions', 'Tingnan ang tax at contributions'),
    },
    {
      value: 'business',
      icon: 'storefront',
      label: tr('Business owner', 'May negosyo'),
      hint: tr('Work out pay for your team', 'Kuwentahin ang sahod ng mga tauhan'),
    },
    {
      value: 'other',
      icon: 'search',
      label: tr('Just looking', 'Tumitingin lang'),
      hint: tr('Try all the calculators', 'Subukan ang lahat ng calculator'),
    },
  ];
}

const INK = '#0E2748';

/** Large cards for the get-started screen, drawn on the blue background. */
export function RoleOptions({ value, onChange }: { value: Role | null; onChange: (role: Role) => void }) {
  const tr = useTr();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: Spacing.md }}>
      {roles(tr).map((role) => {
        const selected = role.value === value;
        return (
          <Pressable
            key={role.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${role.label}. ${role.hint}`}
            onPress={() => onChange(role.value)}
            style={[styles.card, selected ? styles.selected : null]}>
            <View style={[styles.icon, { backgroundColor: selected ? '#F6C644' : '#DCE8F7' }]}>
              <Ionicons name={role.icon} size={24} color={INK} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{role.label}</Text>
              <Text style={styles.hint}>{role.hint}</Text>
            </View>
            <Ionicons
              name={selected ? 'checkmark-circle' : 'ellipse-outline'}
              size={26}
              color={selected ? INK : '#8DA3C0'}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 76,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  selected: { backgroundColor: '#A9CDFB', borderColor: INK },
  icon: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: Fonts.display, fontSize: 18, lineHeight: 24, color: INK },
  hint: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 20, color: '#3B4F6B' },
});
