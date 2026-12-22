import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { isEmulator } from '@/lib/emulator';
import { kv } from '@/lib/kv';

export type Language = 'en' | 'fil';
export type Appearance = 'system' | 'light' | 'dark';
export type Role = 'employee' | 'freelancer' | 'business' | 'other';

interface Preferences {
  language: Language;
  appearance: Appearance;
  /** Chosen on the get-started screen. Decides which calculator opens first. */
  role: Role | null;
  /** Version of the terms this person agreed to. 0 means none yet. */
  acceptedTerms: number;
}

interface PreferencesContextValue extends Preferences {
  scheme: 'light' | 'dark';
  update: (patch: Partial<Preferences>) => void;
}

const KEY = 'preferences';
const DEFAULTS: Preferences = { language: 'en', appearance: 'system', role: null, acceptedTerms: 0 };
const LANGUAGES: Language[] = ['en', 'fil'];
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];
const ROLES: Role[] = ['employee', 'freelancer', 'business', 'other'];

/** Reads saved preferences. Anything missing, corrupt or no longer supported falls back to its default. */
export function parsePreferences(raw: string | null): Preferences {
  try {
    const saved = JSON.parse(raw ?? '{}');
    return {
      language: LANGUAGES.includes(saved?.language) ? saved.language : DEFAULTS.language,
      appearance: APPEARANCES.includes(saved?.appearance) ? saved.appearance : DEFAULTS.appearance,
      role: ROLES.includes(saved?.role) ? saved.role : DEFAULTS.role,
      acceptedTerms: Number.isInteger(saved?.acceptedTerms) ? saved.acceptedTerms : DEFAULTS.acceptedTerms,
    };
  } catch {
    return DEFAULTS;
  }
}

function load(): Preferences {
  try {
    const saved = parsePreferences(kv.get(KEY));
    // For demos: the emulator shows the get-started screens every time the app starts. Saved results stay.
    return isEmulator ? { ...saved, role: DEFAULTS.role, acceptedTerms: DEFAULTS.acceptedTerms } : saved;
  } catch {
    return DEFAULTS;
  }
}

function save(prefs: Preferences) {
  try {
    kv.set(KEY, JSON.stringify(prefs));
  } catch {
    // Storage is full or unavailable: the choice still applies until the app closes.
  }
}

const PreferencesContext = createContext<PreferencesContextValue>({
  ...DEFAULTS,
  scheme: 'light',
  update: () => {},
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [prefs, setPrefs] = useState(load);
  const scheme = prefs.appearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : prefs.appearance;
  useEffect(() => save(prefs), [prefs]);
  // Functional update, so two changes in the same tick do not overwrite each other.
  const update = (patch: Partial<Preferences>) => setPrefs((current) => ({ ...current, ...patch }));
  return <PreferencesContext value={{ ...prefs, scheme, update }}>{children}</PreferencesContext>;
}

export const usePreferences = () => use(PreferencesContext);

/** tr('Take-home pay', 'Maiuuwing sahod') returns the text for the chosen language. */
export function useTr() {
  const { language } = usePreferences();
  return (en: string, fil: string) => (language === 'fil' ? fil : en);
}
