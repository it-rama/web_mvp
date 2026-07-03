// src/data/taxonomy.ts
// Single-source taxonomy keyed by category stable id — the one place both the
// Tina dropdown and the build-time validator (content.config.ts superRefine)
// consult. Stable `id` is deliberately distinct from display `label`
// (kebab-case id vs Title Case label) so a later label rename never orphans
// products — the rename-safety property Phase 3 re-tests through Tina.
//
// TAX-03 (Phase 3 stretch): the taxonomy DATA now lives in taxonomy.json, an
// editable Tina `taxonomy` data collection (see tina/config.ts). This module
// re-derives the SAME keyed-object shape + helpers from that JSON so the single
// source of truth is preserved (D-02): the validator and SubcategorySelect keep
// importing { taxonomy }, isValidSubcategory, categoryHasSubcategories,
// CategoryId UNCHANGED. Adding a subcategory in the admin edits the JSON, and
// both consumers pick it up with no hand-duplication. Astro/Vite import JSON
// natively (resolveJsonModule is on by default in the Astro tsconfig).
//
// Deliberate edge case: `welding-apparel` has NO subcategories (empty array).
// This exercises the conditional-required rule in the positive direction — a
// welding-apparel product that OMITS subcategory must build green.
import taxonomyData from './taxonomy.json';

type Subcategory = { id: string; label: string };
type CategoryEntry = { label: string; subcategories: Subcategory[] };

// Re-derive the keyed-by-stable-id object shape the consumers already expect
// (taxonomy.gloves, taxonomy['welding-apparel'], ...) from the flat editable
// JSON list. Single pass, single source — the JSON is the only place data lives.
export const taxonomy: Record<string, CategoryEntry> = Object.fromEntries(
  taxonomyData.categories.map((c) => [
    c.id,
    { label: c.label, subcategories: c.subcategories },
  ])
);

// Union of the currently-defined category stable ids. Widens to `string` (JSON
// loses `as const` literal narrowing), which is acceptable: the runtime helpers
// below fully validate membership, and the schema enum in content.config.ts is
// the authoritative compile-time allow-list of category ids.
export type CategoryId = string;

// True when the given category has at least one subcategory. Drives the
// conditional-required rule: subcategory required iff this is true. Unknown
// categories return false (no subs) — the schema enum rejects them upstream.
export const categoryHasSubcategories = (c: CategoryId): boolean =>
  (taxonomy[c]?.subcategories.length ?? 0) > 0;

// True when `sub` is a valid stable id for category `c`. A cross-category id
// (e.g. 'high-visibility' asked against 'gloves') returns false — this is the
// stable-id-validity check that rejects a stored label or an orphaned id.
export const isValidSubcategory = (c: CategoryId, sub: string): boolean =>
  (taxonomy[c]?.subcategories ?? []).some((s) => s.id === sub);
