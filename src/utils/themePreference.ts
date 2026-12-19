export type AppThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'velum_theme_v1';

export function resolveInitialTheme(
  savedValue: string | null | undefined,
  prefersDark: boolean
): { theme: AppThemeMode; isExplicitOverride: boolean } {
  if (savedValue === 'dark' || savedValue === 'light') {
    return { theme: savedValue, isExplicitOverride: true };
  }
  return { theme: prefersDark ? 'dark' : 'light', isExplicitOverride: false };
}

export function getThemeColorMeta(theme: AppThemeMode): string {
  return theme === 'dark' ? '#0b0b0d' : '#f6f7f9';
}

export function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function readSavedThemePreference(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function applyThemeToDocument(theme: AppThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', getThemeColorMeta(theme));
  }
}
