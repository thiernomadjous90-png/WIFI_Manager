import type { Config } from "tailwindcss";

// NOTE: on garde la config Tailwind minimale et utility-first exclusive
// (rules.md #1) — pas de plugin CSS custom sauf besoin justifié.
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#0f766e",
          dark: "#115e59",
          light: "#14b8a6",
        },
      },
    },
  },
  plugins: [],
};

export default config;
