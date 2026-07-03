// scripts/observe-slug-collision.mjs
//
// SLUG-02 no-silent-overwrite count assertion (D-07 observe-then-guard).
//
// Tina's NATIVE behavior for two same-caption products is undocumented
// (RESEARCH Open Q4, Pitfall 3): the docs say filenames must be unique but do
// not say whether a collision is BLOCKED, SUFFIXED, or SILENTLY OVERWRITTEN.
// The dangerous case is silent overwrite — the second create destroys the
// first product's file with no warning.
//
// This script is the EMPIRICAL proof that no silent overwrite occurred. It is
// READ-ONLY: it counts `.md` entries in src/content/product/ and asserts the
// count DELTA around the operator's browser collision test. It does NOT create
// products (that is the operator's admin-UI action) and it MUTATES NOTHING.
//
// It ASSERTS ON REAL FILESYSTEM STATE (the counted integer), never on stdout
// text — mirroring prove-failsafe.mjs discipline. The build/count IS the
// validator; no test framework.
//
// Usage:
//   node scripts/observe-slug-collision.mjs                 -> report current count only
//   node scripts/observe-slug-collision.mjs --baseline 6    -> assert delta vs baseline 6
//   BASELINE=6 node scripts/observe-slug-collision.mjs      -> same, via env
//   node scripts/observe-slug-collision.mjs --baseline 6 --expect-delta 2
//
// Semantics of the assertion (SLUG-02):
//   Given a baseline (BEFORE) count and the current (AFTER) count, and an
//   expected delta (default 2 — creating two DISTINCT same-caption products):
//     delta === expected            -> PASS  (exit 0): no silent overwrite;
//                                             both creates produced distinct files.
//     delta <  expected (e.g. 0/1)  -> FAIL  (exit 1): a create did not add a
//                                             file -> a SILENT OVERWRITE (or a
//                                             blocked/suffixed create — see note).
//     delta >  expected             -> WARN  (exit 1): unexpected extra files;
//                                             tree is not in the expected state.
//
// NOTE for the operator: if Tina BLOCKED the second save, the second product
// was never created, so run this with `--expect-delta 1` for the one product
// that WAS created; if Tina appended a SUFFIX, two distinct files exist so the
// default `--expect-delta 2` is the right assertion. Only a count that fails to
// grow by the number of DISTINCT products you created indicates a silent
// overwrite. Record which native behavior you saw in 03-OBSERVATIONS.md.

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCT_DIR = resolve(projectRoot, 'src/content/product');

// --- Read-only measurement of REAL filesystem state ---
// Count active product entries: files ending in `.md` only. This naturally
// excludes `_broken-on-purpose.md.disabled` (the SCAF-05 inert fixture) since
// it does not end in `.md`.
function countProductEntries() {
  return readdirSync(PRODUCT_DIR).filter((name) => name.endsWith('.md')).length;
}

// --- Parse args: --baseline N / BASELINE=N, --expect-delta N ---
function argValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

const baselineRaw = argValue('--baseline') ?? process.env.BASELINE;
const expectDeltaRaw = argValue('--expect-delta');

const current = countProductEntries();

// --- No baseline: report the current count only (this is how the operator
// records the BEFORE number before running the collision test). ---
if (baselineRaw === undefined) {
  console.log('\n========== SLUG-02 ENTRY COUNT ==========');
  console.log(`product dir: ${PRODUCT_DIR}`);
  console.log(`current .md entry count: ${current}`);
  console.log('=========================================\n');
  console.log(
    'No --baseline given: recorded the CURRENT count only. Record this as your'
  );
  console.log(
    'BEFORE number, run the collision test in the admin, then re-run with'
  );
  console.log(`  node scripts/observe-slug-collision.mjs --baseline ${current}`);
  process.exit(0);
}

const baseline = Number.parseInt(baselineRaw, 10);
if (!Number.isInteger(baseline) || baseline < 0) {
  console.error(`FATAL: --baseline must be a non-negative integer, got "${baselineRaw}".`);
  process.exit(1);
}

const expectDelta = expectDeltaRaw === undefined ? 2 : Number.parseInt(expectDeltaRaw, 10);
if (!Number.isInteger(expectDelta) || expectDelta < 0) {
  console.error(`FATAL: --expect-delta must be a non-negative integer, got "${expectDeltaRaw}".`);
  process.exit(1);
}

const delta = current - baseline;

// --- Evidence block (before-count, after-count, delta) BEFORE the verdict ---
console.log('\n========== SLUG-02 NO-SILENT-OVERWRITE EVIDENCE ==========');
console.log(`product dir:     ${PRODUCT_DIR}`);
console.log(`baseline (BEFORE): ${baseline}`);
console.log(`current  (AFTER):  ${current}`);
console.log(`delta:             ${delta} (expected +${expectDelta})`);
console.log('==========================================================\n');

// --- Assertion on the REAL counted state ---
if (delta === expectDelta) {
  console.log(
    `PASS: entry count grew by ${delta} as expected — each create produced a`
  );
  console.log('distinct file. No silent overwrite occurred (SLUG-02).');
  process.exit(0);
}

if (delta < expectDelta) {
  console.error(
    `FAIL: entry count grew by only ${delta} (expected +${expectDelta}). A create`
  );
  console.error(
    'did NOT add a file — this indicates a SILENT OVERWRITE (or a blocked/suffixed'
  );
  console.error(
    'create; re-run with the correct --expect-delta for the products that were'
  );
  console.error('actually created, and record the observed native behavior).');
  process.exit(1);
}

console.error(
  `FAIL: entry count grew by ${delta} (more than the expected +${expectDelta}). The`
);
console.error('content tree is not in the expected state — investigate before trusting the run.');
process.exit(1);
