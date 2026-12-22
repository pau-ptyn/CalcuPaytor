import '@/global.css';

/** Slice colours come from Philippine banknotes, so each part of the pay is recognisable. */
const slices = {
  net: '#F6C644', // ₱500 yellow
  sss: '#A594EA', // ₱100 violet
  philhealth: '#62C795', // ₱200 green
  pagibig: '#F5985A', // ₱20 orange
  tax: '#EE6E78', // ₱50 red
  other: '#9DB3D1',
} as const;

export type SliceKey = keyof typeof slices;
export const SliceColors: Record<SliceKey, string> = slices;

export const Colors = {
  light: {
    text: '#10233F',
    textSecondary: '#52647E',
    background: '#EDF2F8',
    card: '#FFFFFF',
    field: '#F1F5FA',
    border: '#D3DDEA',
    primary: '#1B4A8A',
    primaryText: '#FFFFFF',
    primarySoft: '#DCE8F7',
    panel: '#1B4A8A',
    panelText: '#FFFFFF',
    panelMuted: '#C9DAF1',
    negative: '#B3283A',
    warningSoft: '#FDF1CC',
    warningText: '#6B4E00',
    scrim: 'rgba(16,35,63,0.5)',
  },
  dark: {
    text: '#EAF1FB',
    textSecondary: '#A3B5CF',
    background: '#0C1728',
    card: '#15243B',
    field: '#1D304D',
    border: '#2C4263',
    primary: '#8DB8F2',
    primaryText: '#0C1728',
    primarySoft: '#213A5E',
    panel: '#173C70',
    panelText: '#FFFFFF',
    panelMuted: '#C0D3EE',
    negative: '#FF8F99',
    warningSoft: '#3A3014',
    warningText: '#F6D67C',
    scrim: 'rgba(0,0,0,0.6)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };

export const Fonts = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_500Medium',
  bold: 'HankenGrotesk_700Bold',
  heavy: 'HankenGrotesk_800ExtraBold',
  /** The name, and the big headlines of the get-started screens. */
  display: 'AlbertSans_600SemiBold',
} as const;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const Radius = { sm: 8, md: 12, lg: 20 } as const;
export const MaxContentWidth = 560;
