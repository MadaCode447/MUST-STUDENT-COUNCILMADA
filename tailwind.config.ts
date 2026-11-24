import type { Config } from "tailwindcss";

// Light, neutral theme. Palette names are kept (must / gold) so every page picks up the new look.
// must = greys + near-black + one blue accent. gold = the accent blue (used for highlights and CTAs).
// Replace the accent with MUST's official colour if one is mandated.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        must: {
          50: "#f5f5f7",
          100: "#e8e8ed",
          500: "#0071e3",
          600: "#0066cc",
          700: "#1d1d1f",
          800: "#2d2d30",
          900: "#1d1d1f",
        },
        gold: { 400: "#2997ff", 500: "#0071e3", 600: "#0066cc" },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "system-ui", "sans-serif"],
        serif: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 2px 24px rgba(0,0,0,0.05)",
        lift: "0 8px 40px rgba(0,0,0,0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
