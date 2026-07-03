// tina/fields/SubcategorySelect.tsx
// The first React file in the repo (D-01). A custom Tina `ui.component` field for
// `subcategory`: its <option>s are the CURRENTLY-chosen category's subcategories,
// read from the single-source taxonomy (D-02 — never hand-duplicated). The stored
// value is the stable kebab id (D-03), the visible text is the display label.
//
// TAX-03 DYNAMIC (Phase 3 stretch): unlike the build-time validator — which MUST
// read the static src/data/taxonomy.ts because there is NO Tina server at
// `astro build` time — this ADMIN field reads the taxonomy from Tina's LIVE local
// data layer via the generated client (client.queries.taxonomy). That client hits
// the running local GraphQL server (localhost:4001), which serves the CURRENT
// on-disk taxonomy.json. So a subcategory added moments earlier in the SAME admin
// session (persisted to taxonomy.json through the Taxonomy collection) shows up in
// this dropdown on the next fetch — WITHOUT a dev-server restart. Single source is
// preserved (D-02): taxonomy.json is still the only place the data lives; we just
// read it live instead of from a frozen compile-time snapshot.
//
// Fallback: if the live query fails/unavailable, we fall back to the static import
// so the field never breaks — the same shape either way.
//
// Reactivity (A2 / Pitfall 2): Tina forms are react-final-form. A bare
// form.getState() is a one-shot snapshot that will NOT re-render when the sibling
// `category` changes. So we explicitly SUBSCRIBE to the form's values and force a
// re-render on change, and — on a category switch — clear a now-invalid held
// subcategory id via input.onChange('') so no stale id lingers to fail superRefine.
//
// Welding Apparel edge case (D-01): that category has an empty subcategories array,
// so we render no selectable options and leave the field optional (the build-time
// superRefine requires subcategory to be ABSENT for a no-subs category).
import * as React from 'react';
import { wrapFieldsWithMeta } from 'tinacms'; // A5 VERIFIED: top-level export on 3.9.4
import { client } from '../__generated__/client'; // live local data layer (TAX-03 dynamic)
import { taxonomy as staticTaxonomy } from '../../src/data/taxonomy'; // D-02 fallback only

type Subcategory = { id: string; label: string };
// Category -> its subcategories, in the SAME keyed shape both the static import and
// the live query normalize to. Single source (D-02) regardless of read path.
type TaxonomyMap = Record<string, { subcategories: Subcategory[] }>;

// Normalize the static import into the map shape (fallback path).
const staticMap: TaxonomyMap = Object.fromEntries(
  Object.entries(staticTaxonomy).map(([id, entry]) => [
    id,
    { subcategories: entry.subcategories },
  ])
);

export const SubcategorySelect = wrapFieldsWithMeta(
  ({ input, form }: { input: any; form: any }) => {
    // Explicit subscription to the form's values so this field re-renders the
    // instant `category` changes (A2). Without this, react-final-form does not
    // guarantee a re-render on a sibling-field change.
    const [category, setCategory] = React.useState<string>(
      (form.getState().values?.category as string | undefined) ?? ''
    );

    React.useEffect(() => {
      const unsubscribe = form.subscribe(
        (state: { values?: Record<string, unknown> }) => {
          setCategory((state.values?.category as string | undefined) ?? '');
        },
        { values: true }
      );
      return unsubscribe;
    }, [form]);

    // Live taxonomy map, seeded from the static import so the field is never empty
    // during the first fetch. Replaced by the live data-layer result on each fetch.
    const [taxonomyMap, setTaxonomyMap] = React.useState<TaxonomyMap>(staticMap);
    const [loading, setLoading] = React.useState<boolean>(false);

    // Fetch the taxonomy from Tina's LIVE local data layer. Resolves the current
    // on-disk taxonomy.json (including a subcategory added seconds ago in the same
    // session) — no dev restart needed. Falls back to the static snapshot on error.
    const refetch = React.useCallback(async () => {
      setLoading(true);
      try {
        const res = await client.queries.taxonomy({
          relativePath: 'taxonomy.json',
        });
        const cats = res?.data?.taxonomy?.categories ?? [];
        const next: TaxonomyMap = {};
        for (const c of cats) {
          if (!c?.id) continue;
          const subs: Subcategory[] = [];
          for (const s of c.subcategories ?? []) {
            if (s && s.id) subs.push({ id: s.id, label: s.label });
          }
          next[c.id] = { subcategories: subs };
        }
        // Only adopt a non-empty live result; otherwise keep the static fallback.
        if (Object.keys(next).length > 0) setTaxonomyMap(next);
      } catch {
        // Live layer unavailable (e.g. published/static admin) — keep static map.
        setTaxonomyMap(staticMap);
      } finally {
        setLoading(false);
      }
    }, []);

    // Fetch on mount AND whenever the category changes, so newly-added
    // subcategories surface without a restart (TAX-03 dynamic).
    React.useEffect(() => {
      void refetch();
    }, [refetch, category]);

    // Options for the currently-chosen category. Empty for Welding Apparel (D-01).
    const subs = category ? taxonomyMap[category]?.subcategories ?? [] : [];

    // Pitfall 2: if the held subcategory id is no longer valid for the new
    // category (or was removed from the taxonomy), clear it so a stale/invalid id
    // never lingers into frontmatter. Guarded on `loading` so we don't clear a
    // valid id during an in-flight fetch when subs is momentarily the fallback.
    React.useEffect(() => {
      if (loading) return;
      const current = input.value as string | undefined;
      if (current && !subs.some((s) => s.id === current)) {
        input.onChange('');
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [category, taxonomyMap, loading]);

    return (
      <select
        {...input}
        disabled={subs.length === 0}
        // Refetch on focus too, so opening the dropdown reflects the freshest
        // taxonomy without needing a category toggle.
        onFocus={() => void refetch()}
      >
        <option value="">
          {loading
            ? 'Loading…'
            : subs.length === 0
            ? '(no subcategories)'
            : '— select —'}
        </option>
        {subs.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    );
  }
);
