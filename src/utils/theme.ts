export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'electromartbd_theme_v1';

/**
 * Resolves the initial theme from persisted user preference, falling back to
 * the OS color-scheme preference when no explicit choice has been stored.
 */
export function resolveInitialTheme(
  storedValue: string | null | undefined,
  systemPrefersDark: boolean
): ThemeMode {
  if (storedValue === 'dark') return 'dark';
  if (storedValue === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function readStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return resolveInitialTheme(stored, prefersDark);
  } catch {
    return 'light';
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
