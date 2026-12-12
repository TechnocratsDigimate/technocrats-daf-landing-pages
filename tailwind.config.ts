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
        ink: "#040E18",
        navy: "#0B1722",
        panel: "#12212D",
        line: "#D9D9D9",
        mist: "#F5F5F5",
        slate: "#6B7280",
        signal: "#F02D2B",
        "signal-dark": "#D92321",
        gold: "#d6a84f",
        "gold-soft": "#f3d58a",
        // TDX 2.0 "Signal Editorial" tokens (additive; existing tokens unchanged)
        tdx: {
          ink: "#040E18",
          night: "#081521",
          deep: "#0E1E2E",
          rule: "#1F3142",
          paper: "#F5F5F5",
          bone: "#E9EBED",
          stone: "#5E5A54",
          mist: "#D1D9E3",
          mute: "#94A1B2",
          signal: "#F02D2B",
          "signal-soft": "#FF5C57",
          "signal-ink": "#C42820",
          ice: "#9CC3FF",
          "ice-ink": "#2F5FB0",
          sand: "#E9C79B",
          "sand-ink": "#8A5A1C"
        }
      },
      fontFamily: {
        "tdx-sans": ["var(--font-tdx-sans)", "Inter Tight", "system-ui", "sans-serif"],
        "tdx-serif": ["var(--font-tdx-serif)", "Georgia", "serif"],
        "tdx-mono": ["var(--font-tdx-mono)", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      boxShadow: {
        gold: "0 18px 60px rgba(214, 168, 79, 0.16)"
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        }
      },
      animation: {
        "fade-in": "fadeIn 0.6s ease-out forwards"
      }
    }
  },
  plugins: []
};

export default config;
