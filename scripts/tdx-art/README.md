# TDX artwork pipeline

- `build-art.mjs <source-dir>`: crops and encodes the founder-approved Qwen artworks into
  `public/assets/tdx/art/*.webp`. Source PNGs are not committed (3–6 MB each); crops are recorded in the script.
- `build-logo.mjs`: renders the official `public/assets/brand/wide-logo.svg` (unaltered) to small
  header/footer files in `public/assets/tdx/brand/`. The SVG itself is 74 KB with embedded rasters.
