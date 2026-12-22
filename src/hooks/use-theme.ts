import { Colors, type ThemeColors } from '@/constants/theme';
import { usePreferences } from '@/lib/preferences';

export function useTheme(): ThemeColors {
  return Colors[usePreferences().scheme];
}
