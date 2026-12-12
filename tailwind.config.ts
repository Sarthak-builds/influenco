import type { Config } from "tailwindcss";

// Geist-style tokens (Vercel design language): neutral scale, 1px borders, restrained accent.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        subtle: "var(--bg-subtle)",
        fg: "var(--fg)",
        muted: "var(--muted)",
        line: "var(--border)",
        accent: "var(--accent)",
        success: "var(--success)",
        warn: "var(--warn)",
        danger: "var(--danger)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { DEFAULT: "6px", lg: "8px", xl: "12px" },
      letterSpacing: { tighter: "-0.04em", tight: "-0.02em" },
    },
  },
  plugins: [],
} satisfies Config;
