import type { Config } from "tailwindcss";

/**
 * 5MC BBOX design tokens.
 * Midnight navy carries structure and primary actions; warm amber gold is the
 * 5M Collective accent (used sparingly: highlights, "needs attention").
 */
const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        // Text
        ink: {
          DEFAULT: "#0B1C30",
          2: "#43474E",
          3: "#6B7079",
        },
        // Surfaces & lines
        canvas: "#F6F8FC",
        line: {
          DEFAULT: "#E3E7EE",
          strong: "#C4C6CF",
        },
        // Premium dark surfaces (sidebar)
        midnight: {
          DEFAULT: "#071A33",
          950: "#04101F",
          900: "#061529",
          800: "#0B2340",
          700: "#13305A",
        },
        // Primary
        navy: {
          DEFAULT: "#022448",
          600: "#1E3A5F",
          100: "#DCE7FA",
          50: "#EFF4FF",
        },
        // Brand accent
        gold: {
          DEFAULT: "#E5A93C",
          text: "#8A5A12",
          100: "#FBEBCB",
          50: "#FDF8EE",
        },
        ok: { DEFAULT: "#006A61", 50: "#E8F5F2" },
        danger: { DEFAULT: "#BA1A1A", 50: "#FDF1F0" },
      },
      boxShadow: {
        card: "0 1px 2px rgba(11, 28, 48, 0.06), 0 1px 1px rgba(11, 28, 48, 0.04)",
        pop: "0 12px 32px -8px rgba(11, 28, 48, 0.22), 0 2px 6px rgba(11, 28, 48, 0.08)",
        soft: "0 1px 2px rgba(11, 28, 48, 0.04), 0 4px 16px -4px rgba(11, 28, 48, 0.08)",
        lift: "0 2px 4px rgba(11, 28, 48, 0.04), 0 12px 28px -10px rgba(11, 28, 48, 0.18)",
        glow: "0 0 0 1px rgba(229, 169, 60, 0.35), 0 6px 20px -6px rgba(229, 169, 60, 0.45)",
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-right": {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
        "slide-in-left": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
        "slide-up": "slide-up 180ms ease-out",
        "slide-in-left": "slide-in-left 200ms ease-out",
        "slide-in-right": "slide-in-right 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
