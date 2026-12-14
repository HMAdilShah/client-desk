import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe6",
        card: "#fffdf9",
        ink: "#1c1915",
        mute: "#6e665c",
        line: "#e4dccf",
        pine: {
          DEFAULT: "#0f6e56",
          dark: "#0b5344",
          soft: "#e7f5f0",
        },
        clay: {
          DEFAULT: "#b64022",
          soft: "#fde8e1",
        },
        gold: {
          DEFAULT: "#8a6a12",
          soft: "#f8efd4",
        },
        sidebar: "#17211e",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "ui-serif", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(28, 25, 21, 0.04), 0 12px 32px -20px rgba(28, 25, 21, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
