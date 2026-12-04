import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type WikiTheme = 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff';

export interface ThemeMeta {
  id: WikiTheme;
  label: string;
  description: string;
  swatchBg: string;
  swatchAccent: string;
  isDark: boolean;
}

export const WIKI_THEMES: ThemeMeta[] = [
  {
    id: 'gryffindor',
    label: 'Gryffindor',
    description: 'Deep crimson-obsidian & lion gold',
    swatchBg: '#7f1d1d',
    swatchAccent: '#d9a441',
    isDark: true,
  },
  {
    id: 'slytherin',
    label: 'Slytherin',
    description: 'Dungeon emerald & brushed silver',
    swatchBg: '#145338',
    swatchAccent: '#c0cbd0',
    isDark: true,
  },
  {
    id: 'ravenclaw',
    label: 'Ravenclaw',
    description: 'Midnight sapphire & eagle bronze',
    swatchBg: '#1d3b73',
    swatchAccent: '#c4935c',
    isDark: true,
  },
  {
    id: 'hufflepuff',
    label: 'Hufflepuff',
    description: 'Obsidian badger black & canary gold',
    swatchBg: '#1c1914',
    swatchAccent: '#e5b842',
    isDark: true,
  },
];

interface ThemeContextType {
  theme: WikiTheme;
  setTheme: (theme: WikiTheme) => void;
  cycleTheme: (step?: 1 | -1) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'gryffindor',
  setTheme: () => {},
  cycleTheme: () => {},
});

const THEME_STORAGE_KEY = 'canon_wand_wiki_house_theme';
const WINDOW_NAME_FIELD = '__cwsHouseTheme';
let memoryThemeCache: WikiTheme | null = null;

function isValidTheme(value: string | null | undefined): value is WikiTheme {
  return (
    value === 'gryffindor' ||
    value === 'slytherin' ||
    value === 'ravenclaw' ||
    value === 'hufflepuff'
  );
}

function readWindowNameTheme(): string | null {
  try {
    if (typeof window === 'undefined' || !window.name) return null;
    if (window.name.trim().startsWith('{')) {
      const parsed = JSON.parse(window.name);
      if (parsed && typeof parsed[WINDOW_NAME_FIELD] === 'string') {
        return parsed[WINDOW_NAME_FIELD];
      }
    }
    const match = window.name.match(new RegExp(`${WINDOW_NAME_FIELD}=([a-z]+)`));
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function writeWindowNameTheme(themeValue: WikiTheme) {
  try {
    if (typeof window === 'undefined') return;
    const current = window.name || '';
    if (!current || current.trim().startsWith('{')) {
      let obj: Record<string, unknown> = {};
      if (current.trim().startsWith('{')) {
        try {
          obj = JSON.parse(current) || {};
        } catch {
          obj = {};
        }
      }
      obj[WINDOW_NAME_FIELD] = themeValue;
      window.name = JSON.stringify(obj);
      return;
    }
    const cleaned = current.replace(new RegExp(`\\|?${WINDOW_NAME_FIELD}=[a-z]+`, 'g'), '');
    window.name = cleaned ? `${cleaned}|${WINDOW_NAME_FIELD}=${themeValue}` : `${WINDOW_NAME_FIELD}=${themeValue}`;
  } catch {}
}

function readCookieTheme(): string | null {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${THEME_STORAGE_KEY}=([a-z]+)`));
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function readPersistedTheme(): WikiTheme {
  if (memoryThemeCache && isValidTheme(memoryThemeCache)) {
    return memoryThemeCache;
  }
  try {
    const fromLocal = typeof localStorage !== 'undefined' ? localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (isValidTheme(fromLocal)) return fromLocal;
    const fromSession = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(THEME_STORAGE_KEY) : null;
    if (isValidTheme(fromSession)) return fromSession;
    const fromWin = readWindowNameTheme();
    if (isValidTheme(fromWin)) return fromWin;
    const fromCookie = readCookieTheme();
    if (isValidTheme(fromCookie)) return fromCookie;
    const fromDom = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
    if (isValidTheme(fromDom)) return fromDom;
  } catch {}
  return 'gryffindor';
}

function persistThemeChoice(newTheme: WikiTheme) {
  memoryThemeCache = newTheme;
  try { localStorage.setItem(THEME_STORAGE_KEY, newTheme); } catch {}
  try { sessionStorage.setItem(THEME_STORAGE_KEY, newTheme); } catch {}
  writeWindowNameTheme(newTheme);
  try {
    document.cookie = `${THEME_STORAGE_KEY}=${newTheme}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<WikiTheme>(readPersistedTheme);

  const setTheme = useCallback((next: WikiTheme) => {
    setThemeState(next);
    persistThemeChoice(next);
  }, []);

  const cycleTheme = useCallback((step: 1 | -1 = 1) => {
    setThemeState((prev) => {
      const idx = WIKI_THEMES.findIndex((t) => t.id === prev);
      const safeIdx = idx === -1 ? 0 : idx;
      const next = WIKI_THEMES[(safeIdx + step + WIKI_THEMES.length) % WIKI_THEMES.length].id;
      persistThemeChoice(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && isValidTheme(e.newValue)) {
        memoryThemeCache = e.newValue;
        setThemeState(e.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    persistThemeChoice(theme);
    const meta = WIKI_THEMES.find((t) => t.id === theme) ?? WIKI_THEMES[0];
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', meta.isDark);
  }, [theme]);

  const value = useMemo(
    () => ({ theme, setTheme, cycleTheme }),
    [theme, setTheme, cycleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
