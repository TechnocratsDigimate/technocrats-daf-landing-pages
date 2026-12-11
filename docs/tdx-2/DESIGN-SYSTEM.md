# Design system: "Signal Editorial"

Chosen after rendering 3 directions. Mocks are in the session scratchpad and summarised here:
- **A** ink plus signal red: chosen as the base
- **B** obsidian plus mint: rejected as generic SaaS
- **C** warm paper plus red: merged in for editorial chapters

Result: dark, cinematic "ink" chapters alternate with warm "paper" chapters, so the page reads like a magazine rather than a template. Everything is scoped under `.tdx`, in `components/tdx/tdx.css` plus the `tdx.*` Tailwind tokens, so legacy and protected pages cannot inherit it.

## Colour (`tailwind.config.ts` → `colors.tdx`)
| Token | Hex | Use |
|---|---|---|
| ink / night / deep / rule | #05080D / #0B1119 / #121A25 / #232E3C | Dark chapters, panels, dividers |
| paper / bone / stone | #F3F1EC / #E7E3DA / #5E5A54 | Editorial chapters, body text on paper |
| mist / mute | #D1D9E3 / #94A1B2 | Text on ink |
| signal / signal-ink | #FF413D / #C42820 | **TDX Growth** and primary CTAs (ink text on red for contrast) |
| ice / ice-ink | #9CC3FF / #2F5FB0 | **TDX Intelligence** |
| sand / sand-ink | #E9C79B / #8A5A1C | **TDX Creative** |

## Type (self-hosted, OFL, subset)
- **Inter Tight** variable 400–700: display and UI. Classes `.t-mega`, `.t-display`, `.t-h2`, `.t-h3`, `.t-lead`. Preloaded, 24 KB.
- **Instrument Serif** italic: one accent word per headline (`.t-serif`). Not preloaded, 14 KB.
- **JetBrains Mono** 400: kickers and data labels (`.t-kicker`, `.t-mono`). 5 KB.

## Motion
Tokens `--ease-out`, `--ease-io`, `--dur-1/2/3`.
- Hero headline rises with transform only (LCP-safe).
- Sections reveal on scroll (opacity and transform). Anything already on screen is never hidden.
- Decorative loops (hero particles, orbits, marquee, flow lines) start only after `load` + idle.
- No scroll hijacking.
- `prefers-reduced-motion`: static hero, no reveals, no loops.

## Components (`components/tdx/`)
- Site: `SiteHeader` (mega-menu, mobile sheet), `SiteFooter`, `Primitives` (Container, Kicker, StatusPill, ArrowLink, PageHero, JsonLd)
- Pages: `ServicePage` (10-element service template)
- Interactive: `HeroNetwork` (signature SVG network, no 3D library), `DivisionExplorer`, `FunnelFlow`, `GrowthCalculator`, `AutomationDemo`, `ServiceFinder`, `EnquiryForm`
- `visuals/*`: 7 original SVG service illustrations

## Honesty primitives
- `StatusPill` with Available, Pilot or In development on every product or capability.
- "Simulated demonstration · sample data" on demos.
- "Illustrative" on mock visuals and the calculator disclaimer.
- Rules are in `CONTENT-RULES.md`.

## Logo
The official corporate logo is **not** replaced or altered. The site header uses a typographic wordmark ("Technocrats Digimate" plus a red "TD" monogram tile) as a UI element. Swapping in the official logo file is a one-line change in `SiteHeader.tsx` → `Wordmark` if the owner prefers.
