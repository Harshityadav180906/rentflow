import { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'rentflow-color-scheme';
const ThemeContext = createContext(null);

const getSystemScheme = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const applyMetaScheme = (pref) => {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  meta.content = pref === 'light' || pref === 'dark' ? pref : 'light dark';
};

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
      return 'system';
    }
  });
  const [systemScheme, setSystemScheme] = useState(getSystemScheme);

  useEffect(() => {
    applyMetaScheme(preference);
  }, [preference]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemScheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);

    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setPreferenceState(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setPreference = (next) => {
    const normalized = next === 'light' || next === 'dark' ? next : 'system';
    setPreferenceState(normalized);
    try {
      if (normalized === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  };

  // Two-state quick toggle that reverts to 'system' when matching OS
  const toggleTheme = () => {
    const resolved = preference === 'system' ? systemScheme : preference;
    const target = resolved === 'dark' ? 'light' : 'dark';
    setPreference(target === systemScheme ? 'system' : target);
  };

  const resolvedTheme = preference === 'system' ? systemScheme : preference;

  return (
    <ThemeContext.Provider value={{ preference, setPreference, resolvedTheme, systemScheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
};
