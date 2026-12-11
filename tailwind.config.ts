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
          50: "#edf7f0",
          100: "#d9efdf",
          500: "#009639",
          600: "#007a30",
          700: "#075b30",
          800: "#064b2b",
          900: "#043b22",
        },
        gold: { 400: "#25b65a", 500: "#009639", 600: "#007a30" },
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
