import { Platform } from 'react-native';

/** True on the Android Studio emulator, never on a real phone. Its model is "sdk_gphone64_x86_64" or similar. */
export const isEmulator =
  Platform.OS === 'android' && /^(sdk_gphone|Android SDK built for)/.test(Platform.constants.Model);
