// scripts/gen-sample-image.mjs
//
// Deterministic sample-image generator for the IMG-01 image-pipeline proof.
//
// Writes a REAL ≥1600px JPEG to src/content/product/responsive-sample-product.jpg
// using the Sharp that is ALREADY installed transitively via astro@6.4.8
// (verified importable at 0.34.5 — NO new package is added to package.json,
// NO npm install, NO external download). This is the "hand-authored sample
// image" IMG-01 refers to: hand-authored here via a deterministic generator,
// with no external media provider and no downloaded asset.
//
// The image is 1600x1200 with a horizontal gradient so widths 400/800/1200 are
// all at or below the source (Sharp will not upscale) and the transcode is
// meaningful (not a solid single color).
//
// SELF-VERIFYING: after writing, it re-reads the file's Sharp metadata and byte
// size and exits NON-ZERO if the long edge is under 1600px or the file is
// implausibly small (well above a 1×1 placeholder). This makes a bare
// `node scripts/gen-sample-image.mjs` a meaningful gate on its own.

import sharp from 'sharp';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(projectRoot, 'src/content/product/responsive-sample-product.jpg');

const WIDTH = 1600;
const HEIGHT = 1200;
const MIN_LONG_EDGE = 1600;
const MIN_BYTES = 4 * 1024; // well above a 1×1 placeholder (~631 bytes)

// Build a deterministic horizontal gradient as a raw RGB pixel buffer.
// Deterministic: same pixels every run, overwritten idempotently.
const channels = 3;
const raw = Buffer.alloc(WIDTH * HEIGHT * channels);
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    const i = (y * WIDTH + x) * channels;
    raw[i] = Math.round((x / (WIDTH - 1)) * 255); // R ramps left→right
    raw[i + 1] = Math.round((y / (HEIGHT - 1)) * 255); // G ramps top→bottom
    raw[i + 2] = 128; // B constant
  }
}

await sharp(raw, { raw: { width: WIDTH, height: HEIGHT, channels } })
  .jpeg({ quality: 82 })
  .toFile(OUT);

// --- Self-verification ---
const { width, height } = await sharp(OUT).metadata();
const { size } = statSync(OUT);
const longEdge = Math.max(width ?? 0, height ?? 0);

console.log('\n========== SAMPLE-IMAGE EVIDENCE ==========');
console.log(`wrote: ${OUT}`);
console.log(`dimensions: ${width}x${height} (long edge ${longEdge}px)`);
console.log(`byte size: ${size}`);
console.log('===========================================\n');

if (longEdge < MIN_LONG_EDGE) {
  console.error(`FAIL: long edge ${longEdge}px is under required ${MIN_LONG_EDGE}px`);
  process.exit(1);
}
if (size < MIN_BYTES) {
  console.error(`FAIL: byte size ${size} is implausibly small (< ${MIN_BYTES}) — looks like a placeholder`);
  process.exit(1);
}

console.log(`PASS: real sample image ${width}x${height}, ${size} bytes.`);
process.exit(0);
