import type { Config } from "tailwindcss";

// Light, neutral theme. Palette names are kept (must / gold) so every page picks up the new look.
// must = soft greys and near-black. gold = the single blue accent used for highlights and calls to action.
// The same values are mirrored as CSS variables in src/app/globals.css (:root). Change them in both places.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        must: {\n          50: "#fff8ed",\n          100: "#ffedcf",\n          500: "#e87516",\n          600: "#c85b08",\n          700: "#a94b08",\n          800: "#713508",\n          900: "#512c12",\n        },\n        gold: { 400: "#ffd16b", 500: "#f2b632", 600: "#e09a12" },
        emerald: {
          50: "#e4f5f3", 100: "#ccebe7", 200: "#a9ddd5",
          300: "#70cfc0", 400: "#35b7a4", 500: "#087e8b",
          600: "#066873", 700: "#07545d", 800: "#104653", 900: "#102a43",
        },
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
