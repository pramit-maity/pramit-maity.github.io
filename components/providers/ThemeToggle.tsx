'use client';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const hasPointerOrigin = event.detail > 0 && (event.clientX !== 0 || event.clientY !== 0);
    toggleTheme({
      x: hasPointerOrigin ? event.clientX : rect.left + rect.width / 2,
      y: hasPointerOrigin ? event.clientY : rect.top + rect.height / 2,
    });
  };

  return (
    <button
      type="button"
      className={`theme-toggle glass ${className}`}
      onClick={handleClick}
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
