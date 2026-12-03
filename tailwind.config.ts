import type { Config } from "tailwindcss";

// Light, neutral theme. Palette names are kept (must / gold) so every page picks up the new look.
// must = soft greys and near-black. gold = the single blue accent used for highlights and calls to action.
// The same values are mirrored as CSS variables in src/app/globals.css (:root). Change them in both places.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        must: {
          50: "#f5f5f7",
          100: "#e8e8ed",
          500: "#0071e3",
          600: "#0064cc",
          700: "#1d1d1f",
          800: "#2d2d30",
          900: "#1d1d1f",
        },
        gold: { 400: "#2997ff", 500: "#0071e3", 600: "#0064cc" },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "system-ui", "sans-serif"],
        serif: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "Inter", "Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(0,0,0,0.03), 0 12px 32px -20px rgba(0,0,0,0.14)",
        lift: "0 2px 4px rgba(0,0,0,0.03), 0 28px 56px -24px rgba(0,0,0,0.2)",
      },
    },
  },
  plugins: [],
};
export default config;
