/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/renderer/index.html',
    './src/renderer/settings.html',
    './src/renderer/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        /* Legacy semantic names kept so the settings surface stays terse. */
        canvas: 'oklch(var(--bg-void) / <alpha-value>)',
        surface: 'oklch(var(--bg-surface) / <alpha-value>)',
        elevated: 'oklch(var(--bg-elevated) / <alpha-value>)',
        inset: 'oklch(var(--bg-inset) / <alpha-value>)',
        line: 'oklch(var(--border-subtle) / <alpha-value>)',
        lineStrong: 'oklch(var(--border-strong) / <alpha-value>)',
        ink: 'oklch(var(--text-primary) / <alpha-value>)',
        muted: 'oklch(var(--text-secondary) / <alpha-value>)',
        faint: 'oklch(var(--text-tertiary) / <alpha-value>)',
        onaurora: 'oklch(var(--text-on-accent) / <alpha-value>)',
        accent: 'oklch(var(--state-awake) / <alpha-value>)',
        accentSoft: 'oklch(var(--accent-soft) / <alpha-value>)',
        aurora1: 'oklch(var(--aurora-1) / <alpha-value>)',
        aurora2: 'oklch(var(--aurora-2) / <alpha-value>)',
        aurora3: 'oklch(var(--aurora-3) / <alpha-value>)',
        good: 'oklch(var(--state-awake) / <alpha-value>)',
        warn: 'oklch(var(--state-warning) / <alpha-value>)',
        bad: 'oklch(var(--state-danger) / <alpha-value>)',
        info: 'oklch(var(--state-info) / <alpha-value>)',
        meeting: 'oklch(var(--detector-meeting) / <alpha-value>)',
        download: 'oklch(var(--detector-download) / <alpha-value>)',
        compile: 'oklch(var(--detector-compile) / <alpha-value>)',
        presentation: 'oklch(var(--detector-presentation) / <alpha-value>)',
        battery: 'oklch(var(--detector-battery) / <alpha-value>)',
        pow: 'oklch(var(--detector-pow) / <alpha-value>)',
        schedule: 'oklch(var(--detector-schedule) / <alpha-value>)',
        team: 'oklch(var(--detector-team) / <alpha-value>)',
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.01em' }],
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        card: 'var(--shadow-md)',
        elevated: 'var(--shadow-lg)',
        glow: 'var(--shadow-glow-aurora)',
        ring: '0 0 0 1px oklch(var(--border-subtle))',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        xl2: '24px',
        pill: '999px',
      },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        breathe: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.9', transform: 'scale(1.04)' },
        },
        'aurora-spin': {
          to: { transform: 'rotate(360deg)' },
        },
        'live-pulse': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        'toast-in': {
          from: { opacity: '0', transform: 'translateY(12px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'palette-in': {
          from: { opacity: '0', transform: 'translateY(-8px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          from: { backgroundPosition: '-160% 0' },
          to: { backgroundPosition: '260% 0' },
        },
        'shake-x': {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-2px)' },
          '40%': { transform: 'translateX(2px)' },
          '60%': { transform: 'translateX(-2px)' },
          '80%': { transform: 'translateX(2px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        breathe: 'breathe 4s ease-in-out infinite',
        'aurora-spin': 'aurora-spin 18s linear infinite',
        'live-pulse': 'live-pulse 2.6s ease-in-out infinite',
        'toast-in': 'toast-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'palette-in': 'palette-in 320ms cubic-bezier(0.34, 1.56, 0.64, 1) both',
        shimmer: 'shimmer 2.6s linear infinite',
        'shake-x': 'shake-x 360ms ease-in-out',
      },
    },
  },
  plugins: [],
};
