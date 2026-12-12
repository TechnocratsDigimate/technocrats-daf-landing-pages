#!/usr/bin/env node
// Builds the TDX 2.0 artwork derivatives in public/assets/tdx/art/ from the approved source PNGs.
// Usage: node scripts/tdx-art/build-art.mjs <dir-with-source-pngs>
// Sources are the founder-approved artworks (not committed: 3-6 MB each). Crops are recorded here so the
// output is reproducible and reviewable.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = process.argv[2];
if (!SRC) {
  console.error("usage: build-art.mjs <source-dir>");
  process.exit(2);
}
const OUT = path.join(process.cwd(), "public/assets/tdx/art");
fs.mkdirSync(OUT, { recursive: true });

// name: output stem; src: source file; crop: region in source px (omit = full frame); widths: output widths.
const JOBS = [
  // Home hero: full landscape frame for >=768px, 4:5 crop on the red crystal for phones.
  { name: "home-hero", src: "9b94d521-image.png", widths: [960, 1440, 1920] },
  { name: "home-hero-m", src: "9b94d521-image.png", crop: { left: 640, top: 0, width: 1229, height: 1536 }, widths: [420, 640, 828] },
  // Service heroes: 4:5 compositions.
  { name: "svc-performance", src: "b02f0095-image.png", crop: { left: 0, top: 416, width: 1536, height: 1920 }, widths: [480, 800, 1120] },
  { name: "svc-funnels", src: "4e08faba-image.png", crop: { left: 1523, top: 0, width: 1229, height: 1536 }, widths: [480, 800, 1120] },
  { name: "svc-creative", src: "07a0b7cf-image.png", crop: { left: 761, top: 0, width: 1229, height: 1536 }, widths: [480, 800, 1120] },
  { name: "svc-agents", src: "b9911814-image.png", crop: { left: 0, top: 553, width: 1536, height: 1920 }, widths: [480, 800, 1120] },
  { name: "svc-automation", src: "a049b2e4-image.png", crop: { left: 267, top: 0, width: 1229, height: 1536 }, widths: [480, 800, 1120] },
  { name: "svc-social", src: "cf9efda6-image.png", crop: { left: 1072, top: 0, width: 1229, height: 1536 }, widths: [480, 800, 1120] },
  { name: "svc-ai-video", src: "e82c5b3b-image.png", crop: { left: 788, top: 175, width: 900, height: 1125 }, widths: [480, 720, 900] },
];

const manifest = {};
for (const j of JOBS) {
  manifest[j.name] = [];
  for (const w of j.widths) {
    let img = sharp(path.join(SRC, j.src));
    if (j.crop) img = img.extract(j.crop);
    const file = `${j.name}-${w}.webp`;
    const info = await img
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 68, effort: 6, smartSubsample: true })
      .toFile(path.join(OUT, file));
    manifest[j.name].push({ file, width: info.width, height: info.height, kb: Math.round(info.size / 1024) });
  }
}
console.log(JSON.stringify(manifest, null, 1));
