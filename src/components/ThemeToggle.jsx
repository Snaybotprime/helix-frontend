import { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const [colorMode, setColorMode] = useState(() => {
    return document.documentElement.getAttribute('data-color-mode') || 'dark';
  });

  useEffect(() => {
    const saved = localStorage.getItem('helix-color-mode');
    if (saved === 'light') {
      document.documentElement.setAttribute('data-color-mode', 'light');
      setColorMode('light');
    }
  }, []);

  const toggle = () => {
    const next = colorMode === 'dark' ? 'light' : 'dark';
    if (next === 'dark') {
      document.documentElement.removeAttribute('data-color-mode');
    } else {
      document.documentElement.setAttribute('data-color-mode', next);
    }
    setColorMode(next);
    localStorage.setItem('helix-color-mode', next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="btn-icon"
      title={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
    >
      {colorMode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}
