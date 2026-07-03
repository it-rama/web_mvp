// scripts/fix-tina-image-paths.mjs
//
// IMG-02 media-seam bridge (the phase's single documented incompatibility).
//
// TinaCMS 3.9.4, configured with `mediaRoot: 'src/assets/uploads'` and
// `publicFolder: ''`, writes an uploaded image into a product `.md` as a
// LEADING-SLASH absolute-style path:
//
//   image: /src/assets/uploads/<file>.jpg      (A1 / RESEARCH Open Q1 — OBSERVED)
//
// Astro's collection `image()` helper REJECTS that form (it resolves relative
// to the entry file, or as a public/ root path — neither matches). This
// prebuild step rewrites ONLY that Tina-written prefix into the relative form
// that image() resolves from src/content/product/*.md:
//
//   image: ../../assets/uploads/<file>.jpg
//
// It is SCOPED to the `/src/assets/uploads/` prefix so co-located entries that
// already use `image: ./file.jpg` (e.g. responsive-sample-product.md) are NOT
// matched (threat T-03-04: over-broad rewrite corrupting existing entries).
//
// Node built-ins ONLY (fs, node:path, node:url). Idempotent: a second run
// finds nothing to rewrite and reports 0 files. Prints an EVIDENCE line with
// the rewrite count. Mirrors the project-root anchor idiom of
// scripts/prove-failsafe.mjs and scripts/gen-sample-image.mjs.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCT_DIR = resolve(projectRoot, 'src/content/product');

// The OBSERVED Tina-written prefix (leading slash, absolute-style). Scoped so
// that `./file.jpg` co-located entries never match — only the exact Tina form.
// Replacement is the relative path image() resolves from src/content/product/.
const TINA_PREFIX = /(image:\s*)\/src\/assets\/uploads\//g;
const RELATIVE_PREFIX = '$1../../assets/uploads/';

const mdFiles = readdirSync(PRODUCT_DIR).filter((f) => f.endsWith('.md'));

let rewritten = 0;
const rewrittenFiles = [];

for (const name of mdFiles) {
  const full = join(PRODUCT_DIR, name);
  const before = readFileSync(full, 'utf8');
  const after = before.replace(TINA_PREFIX, RELATIVE_PREFIX);
  if (after !== before) {
    writeFileSync(full, after);
    rewritten += 1;
    rewrittenFiles.push(name);
  }
}

console.log('\n========== FIX-TINA-IMAGE-PATHS EVIDENCE ==========');
console.log(`product .md files scanned: ${mdFiles.length}`);
console.log(`files rewritten:           ${rewritten}${rewrittenFiles.length ? ` [${rewrittenFiles.join(', ')}]` : ''}`);
console.log('===================================================\n');

// Not an assertion gate — 0 rewrites is the correct idempotent steady state.
// Exit 0 always; the proof harness asserts the seam actually took effect.
process.exit(0);
