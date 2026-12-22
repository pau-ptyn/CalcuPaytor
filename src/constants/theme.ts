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
    // Gradients are only for the answer at the top and the main button. Everything to read or fill in stays plain.
    headerGradient: 'linear-gradient(180deg, #143A6F 0%, #1B4A8A 100%)',
    panelGradient:
      'radial-gradient(ellipse 300px 96px at 88% 100%, #2864B6 0%, rgba(40,100,182,0) 100%), linear-gradient(180deg, #1B4A8A 0%, #2156A0 100%)',
    buttonGradient: 'linear-gradient(180deg, #2963B4 0%, #1B4A8A 100%)',
    skeleton: '#E2E9F2',
    skeletonShine: 'rgba(255,255,255,0.75)',
    skeletonClear: 'rgba(255,255,255,0)',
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
    headerGradient: 'linear-gradient(180deg, #102C54 0%, #173C70 100%)',
    panelGradient:
      'radial-gradient(ellipse 300px 96px at 88% 100%, #255A9F 0%, rgba(37,90,159,0) 100%), linear-gradient(180deg, #173C70 0%, #1C4884 100%)',
    buttonGradient: 'linear-gradient(180deg, #A6CAF8 0%, #7FAEEC 100%)',
    skeleton: '#22365A',
    skeletonShine: 'rgba(141,184,242,0.22)',
    skeletonClear: 'rgba(141,184,242,0)',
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
