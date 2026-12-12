#!/usr/bin/env node
// Renders the unaltered official wide logo (public/assets/brand/wide-logo.svg, 74 KB with embedded
// rasters) to small header/footer PNG + WebP files. The source SVG is not modified.
import fs from "node:fs";
import sharp from "sharp";

const SRC = "public/assets/brand/wide-logo.svg";
const OUT = "public/assets/tdx/brand";
fs.mkdirSync(OUT, { recursive: true });
for (const h of [28, 56, 84]) {
  const base = sharp(SRC, { density: 300 }).resize({ height: h });
  const a = await base.clone().webp({ quality: 90, alphaQuality: 90, effort: 6 }).toFile(`${OUT}/td-logo-wide-${h}.webp`);
  const b = await base.clone().png({ compressionLevel: 9, palette: true }).toFile(`${OUT}/td-logo-wide-${h}.png`);
  console.log(h, a.width, a.height, Math.round(a.size / 1024) + "KB webp", Math.round(b.size / 1024) + "KB png");
}
