import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      colors: {
        crimson: {
          50: "#fff0f1",
          100: "#ffe1e3",
          200: "#ffc8cc",
          300: "#ffa0a7",
          400: "#ff6673",
          500: "#f83b47",
          600: "#e51d2a",
          700: "#c11420",
          800: "#a0141e",
          900: "#841720",
          950: "#48060c",
        },
        obsidian: {
          50: "#f5f5f6",
          100: "#e5e5e7",
          200: "#cbcbcf",
          300: "#a8a8ae",
          400: "#7d7d86",
          500: "#63636c",
          600: "#55555c",
          700: "#47474e",
          800: "#3d3d43",
          900: "#36363b",
          950: "#111113",
        },
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        float: "float 6s ease-in-out infinite",
        "shimmer": "shimmer 2s linear infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-12px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "noise": "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.05'/%3E%3C/svg%3E\")",
      },
      boxShadow: {
        "glow-red": "0 0 20px rgba(229, 29, 42, 0.4)",
        "glow-red-lg": "0 0 40px rgba(229, 29, 42, 0.5)",
        "card": "0 4px 24px rgba(0,0,0,0.08)",
        "card-hover": "0 12px 48px rgba(0,0,0,0.16)",
      },
    },
  },
  plugins: [],
};

export default config;