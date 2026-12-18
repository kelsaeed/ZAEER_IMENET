import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        throne: "#8B0000",
        barrier: "#1a5c2a",
        board1: "#1a1a2e",
        board2: "#16213e",
        gold: "#d4af37",
        silver: "#C0C0C0",
        zi: {
          deep: "var(--zi-bg-deep)",
          bg: "var(--zi-bg)",
          surface: "var(--zi-surface)",
          raised: "var(--zi-raised)",
          raised2: "var(--zi-raised-2)",
          line: "var(--zi-line)",
          lineStrong: "var(--zi-line-strong)",
          text: "var(--zi-text)",
          text2: "var(--zi-text-2)",
          text3: "var(--zi-text-3)",
          gold: "var(--zi-gold)",
          bone: "var(--zi-bone)",
          ember: "var(--zi-ember)",
          ink: "var(--zi-ink)",
          positive: "var(--zi-positive)",
          negative: "var(--zi-negative)",
        },
      },
      fontFamily: {
        ui: ["var(--font-ui)", "Segoe UI", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-ui)", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      transitionTimingFunction: {
        zi: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animation: {
        "pulse-glow": "pulse-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "float": "float 3s ease-in-out infinite",
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 5px 2px rgba(212,175,55,0.5)" },
          "50%": { boxShadow: "0 0 20px 8px rgba(212,175,55,0.8)" },
        },
        "float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-4px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
