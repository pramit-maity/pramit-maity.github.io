'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`theme-toggle glass ${className}`}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="theme-toggle__icons" aria-hidden="true">
        <Sun className={`theme-toggle__icon ${!isDark ? 'is-active' : ''}`} size={18} strokeWidth={2} />
        <Moon className={`theme-toggle__icon ${isDark ? 'is-active' : ''}`} size={18} strokeWidth={2} />
      </span>
    </button>
  );
}
