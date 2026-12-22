import { act, createElement, useEffect, type ReactNode } from 'react';

import { kv } from '@/lib/kv';
import { parsePreferences, PreferencesProvider, usePreferences, useTr } from '@/lib/preferences';

let mockSystem: string | null = 'light';
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: () => mockSystem }));
let mockEmulator = false;
jest.mock('@/lib/emulator', () => ({
  get isEmulator() {
    return mockEmulator;
  },
}));
jest.mock('@/lib/kv', () => ({ kv: { get: jest.fn(), set: jest.fn(), remove: jest.fn() } }));

// The React Native preset clashes with Jest's jsdom environment, so make a page here before loading react-dom.
const { JSDOM } = jest.requireActual<{ JSDOM: new () => { window: { document: Document } } }>('jsdom');
Object.assign(globalThis, { document: new JSDOM().window.document, IS_REACT_ACT_ENVIRONMENT: true });
// react-dom has no types installed, so describe the one function this test needs.
const { createRoot } = jest.requireActual<{
  createRoot: (el: Element) => { render: (node: ReactNode) => void };
}>('react-dom/client');

const get = jest.mocked(kv.get);
const set = jest.mocked(kv.set);
const DEFAULTS = { language: 'en', appearance: 'system', role: null, acceptedTerms: 0 };
const saves = (patch: object) => ['preferences', JSON.stringify({ ...DEFAULTS, ...patch })];

type Update = ReturnType<typeof usePreferences>['update'];

function Probe({ onUpdate }: { onUpdate: (update: Update) => void }) {
  const { language, appearance, scheme, update } = usePreferences();
  useEffect(() => {
    onUpdate(update);
  });
  const tr = useTr();
  return [language, appearance, scheme, tr('Pay', 'Sahod')].join(' ');
}
let container: HTMLElement;
let update: Update;
function render() {
  container = document.createElement('div');
  const probe = createElement(Probe, { onUpdate: (u) => (update = u) });
  act(() => createRoot(container).render(createElement(PreferencesProvider, null, probe)));
  return container.textContent;
}

beforeEach(() => {
  mockSystem = 'light';
  mockEmulator = false;
  get.mockReset().mockReturnValue(null);
  set.mockReset();
});

describe('parsePreferences', () => {
  it('reads saved choices', () => {
    const saved = { language: 'fil', appearance: 'dark', role: 'freelancer', acceptedTerms: 1 };
    expect(parsePreferences(JSON.stringify(saved))).toEqual(saved);
  });

  it.each([null, '', '{', 'null', '42', '"fil"', '[]'])('falls back to defaults for %p', (raw) => {
    expect(parsePreferences(raw)).toEqual(DEFAULTS);
  });

  it('replaces only the unsupported value and drops unknown keys', () => {
    expect(parsePreferences('{"language":"fil","appearance":"sepia","scheme":"x"}')).toEqual({
      ...DEFAULTS,
      language: 'fil',
    });
  });

  it('asks again when the role or accepted terms are unreadable', () => {
    expect(parsePreferences('{"role":"pilot","acceptedTerms":"yes"}')).toEqual(DEFAULTS);
  });
});

describe('PreferencesProvider', () => {
  it('starts in English and follows the phone', () => {
    expect(render()).toBe('en system light Pay');
    mockSystem = 'dark';
    expect(render()).toBe('en system dark Pay');
  });

  it('treats an unknown phone scheme as light', () => {
    mockSystem = null;
    expect(render()).toBe('en system light Pay');
  });

  it('restores saved choices over the phone setting', () => {
    get.mockReturnValue('{"language":"fil","appearance":"dark"}');
    expect(render()).toBe('fil dark dark Sahod');
  });

  it('remembers the accepted terms on a phone, and starts over only on the emulator', () => {
    const saved = { language: 'fil', appearance: 'dark', role: 'freelancer', acceptedTerms: 1 };
    get.mockReturnValue(JSON.stringify(saved));
    render();
    expect(set).toHaveBeenLastCalledWith('preferences', JSON.stringify(saved));
    mockEmulator = true;
    render();
    expect(set).toHaveBeenLastCalledWith(...saves({ language: 'fil', appearance: 'dark' }));
  });

  it('still starts when storage cannot be read', () => {
    get.mockImplementation(() => {
      throw new Error('locked');
    });
    expect(render()).toBe('en system light Pay');
  });

  it('applies and saves a change at once', () => {
    render();
    act(() => update({ language: 'fil' }));
    expect(container.textContent).toBe('fil system light Sahod');
    expect(set).toHaveBeenLastCalledWith(...saves({ language: 'fil' }));
  });

  it('keeps both of two changes made in the same tick', () => {
    render();
    act(() => {
      update({ language: 'fil' });
      update({ appearance: 'dark' });
    });
    expect(container.textContent).toBe('fil dark dark Sahod');
    expect(set).toHaveBeenLastCalledWith(...saves({ language: 'fil', appearance: 'dark' }));
  });

  it('still applies a change when saving fails', () => {
    set.mockImplementation(() => {
      throw new Error('full');
    });
    render();
    act(() => update({ appearance: 'dark' }));
    expect(container.textContent).toBe('en dark dark Pay');
  });
});
