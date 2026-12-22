import { StyleSheet, View } from 'react-native';

const CLOUDS = [
  'radial-gradient(circle 240px at 10% 102%, #2C6BC4 0%, rgba(44, 107, 196, 0) 100%)',
  'radial-gradient(circle 380px at 85% 95%, #6FAAF6 0%, rgba(111, 170, 246, 0) 100%)',
  'radial-gradient(circle 340px at 0% 50%, #0C2347 0%, rgba(12, 35, 71, 0) 100%)',
  'radial-gradient(circle 360px at 97% 7%, #4F93F0 0%, rgba(79, 147, 240, 0) 100%)',
  'linear-gradient(180deg, #1B4A8A 0%, #163D74 100%)',
].join(', ');

/** The blended blue background shared by the loading and get-started screens. */
export function BlueClouds() {
  return <View style={[StyleSheet.absoluteFill, { backgroundImage: CLOUDS }]} />;
}

/** The get-started progress line. The line of the loading screen travels here and splits into it. */
export const ProgressLine = { side: 24, bottom: 20, height: 4, gap: 8 } as const;
