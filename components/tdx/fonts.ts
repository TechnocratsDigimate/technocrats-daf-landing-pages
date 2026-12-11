import localFont from "next/font/local";

// Self-hosted OFL fonts (see app/fonts/LICENSES.txt). Scoped to TDX 2.0 pages via CSS variables.
export const sans = localFont({
  src: "../../app/fonts/inter-tight-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-tdx-sans",
  display: "swap",
});

export const serif = localFont({
  src: [
    { path: "../../app/fonts/instrument-serif-latin-400-italic.woff2", style: "italic", weight: "400" },
    { path: "../../app/fonts/instrument-serif-latin-400-normal.woff2", style: "normal", weight: "400" },
  ],
  variable: "--font-tdx-serif",
  display: "swap",
  preload: false,
});

export const mono = localFont({
  src: "../../app/fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "400",
  variable: "--font-tdx-mono",
  display: "swap",
  preload: false,
});

export const fontVariables = `${sans.variable} ${serif.variable} ${mono.variable}`;
