import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        grass: {
          300: "#6fd25b",
          400: "#55b94a",
          500: "#3f9f3c"
        },
        stone: {
          100: "#d6d6cf",
          300: "#9e9f9a",
          500: "#595a57",
          700: "#373734",
          900: "#1d1d1c"
        },
        dirt: {
          300: "#8f6946",
          500: "#68492c",
          700: "#4a311b"
        },
        gold: {
          300: "#f7eb87",
          500: "#d8c83b"
        }
      },
      boxShadow: {
        pixel: "0 0 0 2px rgba(0,0,0,0.4), 6px 6px 0 rgba(0,0,0,0.22)",
        insetPixel: "inset 2px 2px 0 rgba(255,255,255,0.28), inset -2px -2px 0 rgba(0,0,0,0.4)"
      },
      animation: {
        "xp-glow": "xp-glow 1.2s steps(3, end) infinite",
        "wood-pop": "wood-pop 180ms steps(2, end)",
        "panel-rise": "panel-rise 280ms steps(4, end)"
      },
      keyframes: {
        "xp-glow": {
          "0%, 100%": { filter: "brightness(1)" },
          "50%": { filter: "brightness(1.14)" }
        },
        "wood-pop": {
          "0%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(2px)" },
          "100%": { transform: "translateY(0)" }
        },
        "panel-rise": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        }
      },
      fontFamily: {
        pixel: [
          "\"Press Start 2P\"",
          "\"ZCOOL QingKe HuangYou\"",
          "monospace"
        ],
        body: [
          "\"ZCOOL QingKe HuangYou\"",
          "\"Segoe UI\"",
          "sans-serif"
        ]
      }
    }
  },
  plugins: []
};

export default config;

