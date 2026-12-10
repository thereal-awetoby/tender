import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0f172a",
        muted: "#64748b",
        surface: "#f8fafc",
        line: "#e2e8f0",
        brand: {
          DEFAULT: "#0f766e",
          dark: "#0b5f59",
          light: "#ecfdf9",
        },
        danger: "#b91c1c",
        warn: "#b45309",
        ok: "#15803d",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,0.04), 0 6px 24px rgba(15,23,42,0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
