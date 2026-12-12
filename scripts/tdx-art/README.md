# TDX artwork pipeline

- `build-art.mjs <source-dir>`: crops and encodes the founder-approved Qwen artworks into
  `public/assets/tdx/art/*.webp`. Source PNGs are not committed (3–6 MB each); crops are recorded in the script.
- `build-logo.mjs`: renders the official `public/assets/brand/wide-logo.svg` (unaltered) to small
  header/footer files in `public/assets/tdx/brand/`. The SVG itself is 74 KB with embedded rasters.

## Partnership motion benchmark

`public/assets/tdx/motion/partnership-benchmark.mp4` is the supplied `TDX-06-partnership-benchmark.mp4`, byte-for-byte
(sha256 prefix `37c9266b05e27731`; H.264 High, 1280×720, 30 fps, 6 s, no audio, `moov` before `mdat`). It was not regenerated.
The poster is frame t=4.0 s: `ffmpeg -ss 4.0 -i <mp4> -frames:v 1 poster.png`, then sharp `resize(960).webp({quality:62})`.
