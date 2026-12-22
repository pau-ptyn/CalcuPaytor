import { kv } from '@/lib/kv';

/** The app language, read outside React from the same saved entry as lib/preferences. */
export function payslipLanguage(): 'en' | 'fil' {
  try {
    return JSON.parse(kv.get('preferences') ?? '{}')?.language === 'fil' ? 'fil' : 'en';
  } catch {
    return 'en';
  }
}
