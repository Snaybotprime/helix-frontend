/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-canvas)',
        panel: 'var(--color-panel)',
        'panel-hover': 'var(--color-panel-hover)',
        // Backward-compat aliases so existing classes still work
        surface: 'var(--color-panel)',
        elevated: 'var(--color-panel-hover)',
        border: 'var(--color-border)',
        'border-hover': 'var(--color-border)',
        foreground: 'var(--color-foreground)',
        secondary: 'var(--color-secondary)',
        muted: 'var(--color-muted)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent)',
        'accent-muted': 'var(--accent)',
        success: 'var(--color-success)',
        danger: 'var(--color-danger)',
        warning: 'var(--color-warning)',
        info: 'var(--color-warning)',
        // Category accent colors
        'cat-compliance': 'var(--category-compliance)',
        'cat-lending': 'var(--category-lending)',
        'cat-yield': 'var(--category-yield)',
        'cat-protocol': 'var(--category-protocol)',
      },
      fontFamily: {
        mono: ['var(--font-mono-face)', 'monospace'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
      },
      borderColor: {
        DEFAULT: 'var(--color-border)',
      },
      borderRadius: {
        DEFAULT: '12px',
        panel: 'var(--panel-radius)',
      },
      boxShadow: {
        panel: 'var(--panel-glow)',
      },
      backgroundImage: {
        'accent-gradient': 'var(--accent-gradient)',
      },
    },
  },
  plugins: [],
}
