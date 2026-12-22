import rates2026 from './rates/2026.json';

export type Rates = typeof rates2026;

/** Rates bundled with the app. Phase 3 will allow newer rates fetched from the API to override these. */
export const DEFAULT_RATES: Rates = rates2026;
