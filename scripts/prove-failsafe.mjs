// scripts/prove-failsafe.mjs
//
// SCAF-05 empirical proof (the phase's single most load-bearing evidence).
//
// Proves the build fail-safe bites: a deliberately-broken CONTENT entry makes
// `astro build` exit NON-ZERO (the build refuses to publish a broken page),
// while valid content builds green (exit 0 — no false positive).
//
// It ASSERTS THE ACTUAL PROCESS EXIT CODE (the captured integer), not stdout
// text — RESEARCH Open Question 1 asked for the observed exit integer, and a
// CONTENT-entry violation is used deliberately (NOT a config violation, whose
// known Astro bug #13994 exits 0 and would give a false pass — RESEARCH
// Pitfall 3).
//
// Deterministic and self-restoring: the fixture is renamed active only for the
// negative run and ALWAYS restored to `.disabled` in a `finally`, so the tree
// is left clean/green even if an assertion throws. No test framework — the
// build IS the validator.

import { spawnSync } from 'node:child_process';
import { renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DISABLED = resolve(projectRoot, 'src/content/product/_broken-on-purpose.md.disabled');
const ACTIVE = resolve(projectRoot, 'src/content/product/_broken-on-purpose.md');

// Run `astro build` and return its actual process exit code (integer).
function build() {
  const r = spawnSync('npx', ['astro', 'build'], {
    cwd: projectRoot,
    shell: true,
    stdio: 'inherit',
  });
  // .status is the exit code; null (e.g. killed by signal) -> treat as failure.
  return r.status === null ? 1 : r.status;
}

let negativeExit;
let positiveExit;

try {
  // --- Step 1: NEGATIVE (broken entry active) ---
  if (!existsSync(DISABLED)) {
    console.error(`FATAL: fixture not found at ${DISABLED}`);
    process.exit(1);
  }
  console.log('\n=== NEGATIVE run: activating broken content entry ===');
  renameSync(DISABLED, ACTIVE);
  negativeExit = build();
} finally {
  // --- Step 2: RESTORE (always, even if an assertion below throws) ---
  if (existsSync(ACTIVE)) {
    renameSync(ACTIVE, DISABLED);
  }
}

// --- Step 3: POSITIVE (fixture inert again) ---
console.log('\n=== POSITIVE run: broken entry restored to inert; valid content only ===');
positiveExit = build();

// --- Evidence (the captured exit integers — SCAF-05 / RESEARCH Open Q1) ---
console.log('\n========== SCAF-05 FAIL-SAFE EVIDENCE ==========');
console.log(`NEGATIVE build exit: ${negativeExit} (expected != 0)`);
console.log(`POSITIVE build exit: ${positiveExit} (expected == 0)`);
console.log('================================================\n');

// --- Assertions on the actual process exit codes ---
const negativeOk = negativeExit !== 0;
const positiveOk = positiveExit === 0;

if (negativeOk && positiveOk) {
  console.log('PASS: broken content fails the build; valid content builds green.');
  process.exit(0);
}

if (!negativeOk) {
  console.error('FAIL: broken content did NOT fail the build (fail-safe did not bite).');
}
if (!positiveOk) {
  console.error('FAIL: valid content did NOT build green (false positive).');
}
process.exit(1);
