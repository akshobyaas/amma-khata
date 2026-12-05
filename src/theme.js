// Themes: black / white with golden amber and strong red accents.
// Amma always gets light; Akshobya can switch between dark and light.
export const THEMES = {
  dark:  { base: '#000000', text: '#FFFFFF', gold: '#FFBA08', red: '#C50022' },
  light: { base: '#FFFFFF', text: '#000000', gold: '#FFBA08', red: '#C50022' },
};

const KEY = 'lekka-theme';

export function resolveTheme(role, saved) {
  if (role === 'amma') return 'light';
  return saved === 'light' || saved === 'dark' ? saved : 'dark';
}

export function savedTheme() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function saveTheme(name) {
  try { localStorage.setItem(KEY, name); } catch {}
}

// Also remembers the role so the pre-paint script in index.html picks the right theme next time.
export function applyTheme(name, role, root = document.documentElement) {
  root.dataset.theme = name;
  root.dataset.role = role || '';
  try { localStorage.setItem('lekka-role', role || ''); } catch {}
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = name === 'dark' ? THEMES.dark.base : THEMES.light.red;
}
