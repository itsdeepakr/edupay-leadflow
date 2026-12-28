import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        crimson: {
          50: "#FBF0F2",
          100: "#F6DCE0",
          200: "#EBC8CE",
          300: "#DDA0AA",
          400: "#C84B5B",
          500: "#B32B3E",
          600: "#9B1C2E",
          700: "#7D1524",
          800: "#63101D",
          900: "#4A0C16",
          DEFAULT: "#9B1C2E",
        },
        ivory: {
          DEFAULT: "#FAF8F4",
          card: "#FFFFFF",
          surface: "#FFFEFC",
          muted: "#F4F0E8",
        },
        parchment: {
          DEFAULT: "#E8E1D9",
          hover: "#D8CDC0",
          subtle: "#F1ECE5",
        },
        charcoal: {
          DEFAULT: "#1E191A",
          secondary: "#6E6366",
          muted: "#92878A",
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(30 25 26 / 0.04)",
        elevated: "0 6px 20px -6px rgb(30 25 26 / 0.08)",
        drawer: "-8px 0 32px -12px rgb(30 25 26 / 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;
