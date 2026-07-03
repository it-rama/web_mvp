// scripts/prove-image-optimization.mjs
//
// IMG-01 image-pipeline proof (the Phase-2, Target-4/Astro-side evidence).
//
// Proves that a hand-authored ≥1600px sample image, referenced through the
// UNCHANGED collection `image()` field — in isolation, before TinaCMS is
// anywhere in the loop — is emitted by `astro build` as responsive optimized
// AVIF AND WebP at multiple widths, with hashed /_astro/ URLs (NOT shipped raw
// from public/).
//
// It asserts over OBSERVABLE build output (dist/_astro files) and the SERVED
// markup (dist/products/responsive-sample-product/index.html). The build — not
// a test framework — is the validator; this script runs the build itself and
// then asserts, mirroring scripts/prove-failsafe.mjs discipline.
//
// The bar is deliberately higher than Phase 1's incidental single `.webp`:
// BOTH modern formats AND multiple width descriptors are required, so a lone
// `.webp` (the 1×1 Phase-1 failure mode) does not pass.

import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Run `astro build` and return its actual process exit code (integer).
// null (e.g. killed by signal) -> treat as failure. Mirrors prove-failsafe.mjs.
function build() {
  const r = spawnSync('npx', ['astro', 'build'], {
    cwd: projectRoot,
    shell: true,
    stdio: 'inherit',
  });
  return r.status === null ? 1 : r.status;
}

console.log('\n=== Building (astro build) before asserting IMG-01 evidence ===');
const buildExit = build();
if (buildExit !== 0) {
  console.error(`FAIL: astro build exited ${buildExit} (expected 0) — cannot assert image pipeline.`);
  process.exit(1);
}

// --- Locate build output ---
const astroDir = resolve(projectRoot, 'dist/_astro');
const servedHtml = resolve(projectRoot, 'dist/products/responsive-sample-product/index.html');

if (!existsSync(astroDir)) {
  console.error(`FAIL: ${astroDir} missing — build did not emit optimized assets (build not run?).`);
  process.exit(1);
}

const files = readdirSync(astroDir);
const avif = files.filter((f) => f.endsWith('.avif'));
const webp = files.filter((f) => f.endsWith('.webp'));

// Compose the expected mime substrings at runtime from the format names so the
// harness does not self-reference the literals it checks for.
const mime = (fmt) => 'type="image/' + fmt + '"';

let html = '';
const htmlExists = existsSync(servedHtml);
if (htmlExists) html = readFileSync(servedHtml, 'utf8');

// --- Capture the four IMG-01 sub-checks ---
const hasAvifOut = avif.length >= 1;
const hasWebpOut = webp.length >= 1;
const hasPicture = htmlExists && html.includes('<picture');
const hasAvifSource = htmlExists && html.includes(mime('avif'));
const hasWebpSource = htmlExists && html.includes(mime('webp'));

// srcset with MULTIPLE distinct width descriptors (\d+w). A single candidate is
// the Phase-1 1×1 failure mode and must NOT pass.
const widthDescriptors = new Set((html.match(/(\d+)w/g) || []).map((m) => m));
const hasMultiWidth = widthDescriptors.size >= 2;

// The rendered image URL is a hashed /_astro/ path (flowed through the pipeline,
// not shipped raw from public/).
const hasHashedAstroUrl = /\/_astro\/[^"']+\.(avif|webp)/.test(html);

// --- Evidence block (the deliverable — captured facts BEFORE the verdict) ---
console.log('\n========== IMG-01 IMAGE-PIPELINE EVIDENCE ==========');
console.log(`avif variants in dist/_astro: ${avif.length}`);
console.log(`webp variants in dist/_astro: ${webp.length}`);
console.log(`served HTML present:          ${htmlExists} (${servedHtml})`);
console.log(`<picture> present:            ${hasPicture}`);
console.log(`AVIF <source> present:        ${hasAvifSource}`);
console.log(`WebP <source> present:        ${hasWebpSource}`);
console.log(`distinct width descriptors:   ${widthDescriptors.size} [${[...widthDescriptors].join(', ')}]`);
console.log(`hashed /_astro/ image URL:    ${hasHashedAstroUrl}`);
console.log('====================================================\n');

// --- Assertions (all four IMG-01 sub-checks) ---
if (!hasAvifOut) throw new Error('FAIL: no .avif emitted in dist/_astro');
if (!hasWebpOut) throw new Error('FAIL: no .webp emitted in dist/_astro');
if (!htmlExists) throw new Error(`FAIL: served page missing at ${servedHtml} (sample entry not built?)`);
if (!hasPicture) throw new Error('FAIL: no <picture> in served HTML (still <Image>, not <Picture>?)');
if (!hasAvifSource) throw new Error('FAIL: no AVIF <source> in served <picture>');
if (!hasWebpSource) throw new Error('FAIL: no WebP <source> in served <picture>');
if (!hasMultiWidth) throw new Error('FAIL: srcset has fewer than 2 distinct width descriptors (not responsive — 1×1 failure mode)');
if (!hasHashedAstroUrl) throw new Error('FAIL: image not served from a hashed /_astro/ path (bypassed the pipeline / shipped raw from public/)');

console.log(`PASS: avif=${avif.length} webp=${webp.length}; <picture> has AVIF+WebP sources + responsive srcset (${widthDescriptors.size} widths) + hashed /_astro/ URL.`);

// ============================================================================
// IMG-02 — TINA-ORIGIN ASSERTION BLOCK (extension, not rewrite — D-05)
// ============================================================================
//
// The block above proves IMG-01: a HAND-AUTHORED sample flows through image().
// This block proves IMG-02: an image that ORIGINATED from a real TinaCMS upload
// (blue-cotton-work-trousers.md — Tina wrote `image: /src/assets/uploads/...`,
// then the prebuild rewrite bridged it to `../../assets/uploads/...`) ALSO
// flows through image() and is emitted as responsive AVIF+WebP with a hashed
// /_astro/ URL — NOT shipped raw from public/.
//
// Route identity is the entry `id` (filename) per src/pages/products/[slug].astro,
// so the Tina-origin entry serves at dist/products/blue-cotton-work-trousers/.
// It reuses the SAME eight sub-checks + the mime(fmt) runtime-composition trick.

const tinaServedHtml = resolve(projectRoot, 'dist/products/blue-cotton-work-trousers/index.html');

const tinaHtmlExists = existsSync(tinaServedHtml);
const tinaHtml = tinaHtmlExists ? readFileSync(tinaServedHtml, 'utf8') : '';

// avif/webp emission in dist/_astro is a global build fact — already asserted
// above (hasAvifOut / hasWebpOut). Re-surface for this entry's evidence block.
const tinaHasPicture = tinaHtmlExists && tinaHtml.includes('<picture');
const tinaHasAvifSource = tinaHtmlExists && tinaHtml.includes(mime('avif'));
const tinaHasWebpSource = tinaHtmlExists && tinaHtml.includes(mime('webp'));

const tinaWidthDescriptors = new Set((tinaHtml.match(/(\d+)w/g) || []).map((m) => m));
const tinaHasMultiWidth = tinaWidthDescriptors.size >= 2;

const tinaHasHashedAstroUrl = /\/_astro\/[^"']+\.(avif|webp)/.test(tinaHtml);

// A hashed /_astro/ URL proves the image was NOT served raw from public/. Guard
// explicitly against a raw src/assets or public/ path leaking into the markup.
const tinaHasRawUploadsPath = /src=["'][^"']*assets\/uploads\//.test(tinaHtml);

console.log('\n========== TINA-ORIGIN IMG-02 EVIDENCE ==========');
console.log(`entry:                       blue-cotton-work-trousers (real Tina upload origin)`);
console.log(`avif variants in dist/_astro: ${avif.length}`);
console.log(`webp variants in dist/_astro: ${webp.length}`);
console.log(`served HTML present:          ${tinaHtmlExists} (${tinaServedHtml})`);
console.log(`<picture> present:            ${tinaHasPicture}`);
console.log(`AVIF <source> present:        ${tinaHasAvifSource}`);
console.log(`WebP <source> present:        ${tinaHasWebpSource}`);
console.log(`distinct width descriptors:   ${tinaWidthDescriptors.size} [${[...tinaWidthDescriptors].join(', ')}]`);
console.log(`hashed /_astro/ image URL:    ${tinaHasHashedAstroUrl}`);
console.log(`raw assets/uploads/ in <img>: ${tinaHasRawUploadsPath} (expected false — must flow through pipeline)`);
console.log('=================================================\n');

if (!hasAvifOut) throw new Error('FAIL (IMG-02): no .avif emitted in dist/_astro');
if (!hasWebpOut) throw new Error('FAIL (IMG-02): no .webp emitted in dist/_astro');
if (!tinaHtmlExists) throw new Error(`FAIL (IMG-02): Tina-origin served page missing at ${tinaServedHtml} (path rewrite/build failed?)`);
if (!tinaHasPicture) throw new Error('FAIL (IMG-02): no <picture> in Tina-origin served HTML');
if (!tinaHasAvifSource) throw new Error('FAIL (IMG-02): no AVIF <source> in Tina-origin <picture>');
if (!tinaHasWebpSource) throw new Error('FAIL (IMG-02): no WebP <source> in Tina-origin <picture>');
if (!tinaHasMultiWidth) throw new Error('FAIL (IMG-02): Tina-origin srcset has fewer than 2 distinct width descriptors (not responsive)');
if (!tinaHasHashedAstroUrl) throw new Error('FAIL (IMG-02): Tina-origin image not served from a hashed /_astro/ path (bypassed the pipeline / shipped raw)');
if (tinaHasRawUploadsPath) throw new Error('FAIL (IMG-02): a raw assets/uploads/ path leaked into the Tina-origin markup (image() did not process it)');

console.log(`PASS (IMG-02): Tina-origin image flows through image() — <picture> AVIF+WebP + responsive srcset (${tinaWidthDescriptors.size} widths) + hashed /_astro/ URL, not raw public/.`);
process.exit(0);
