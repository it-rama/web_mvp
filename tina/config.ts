// tina/config.ts
// Local-mode Tina schema (D-10): no clientId, no token, no Tina Cloud — the
// admin runs against the working tree on localhost only. Cloud auth is Phase 4.
//
// This product collection MIRRORS src/content.config.ts (caption, category,
// subcategory, image, featured) with NO `slug` and NO `body` field — routing is
// by entry id (the auto-slugified filename), see src/pages/products/[slug].astro.
//
// The category dropdown OPTIONS are imported from the single-source taxonomy
// (D-02) — never hand-duplicated — so a label rename cannot drift the two apart.
// The saved value is the stable id (kebab key), label is the display string
// (D-03), which the existing build-time superRefine re-validates.
import { defineConfig } from 'tinacms';
import { taxonomy } from '../src/data/taxonomy';
// Plan 03: the dependent, category-driven subcategory field (D-01). Its options
// come from the single-source taxonomy and it writes the stable id (D-02/D-03).
import { SubcategorySelect } from './fields/SubcategorySelect';

// Category options built from the single source (D-02): value = stable id key,
// label = display label. Object.entries preserves the taxonomy insertion order.
const categoryOptions = Object.entries(taxonomy).map(([id, entry]) => ({
  value: id,
  label: entry.label,
}));

export default defineConfig({
  // Phase 4 (AUTH-01): cloud keys are now env-driven. A MISSING
  // TINA_PUBLIC_CLIENT_ID keeps Phase 3's working LOCAL mode reachable (D-10) —
  // values resolve to null / 'main' and Tina runs against the working tree, so
  // this switch is non-destructive. Set the 3 env vars (in .env locally / in
  // Cloudflare Pages env vars) to emit a cloud-connected admin for the login test.
  branch: process.env.TINA_BRANCH || 'main',
  clientId: process.env.TINA_PUBLIC_CLIENT_ID || null, // cloud vs local switch
  token: process.env.TINA_TOKEN || null, // sensitive: never committed (.env gitignored)
  build: {
    outputFolder: 'admin',
    publicFolder: 'public',
  },
  // Media seam (D-04, Plan 02 / IMG-02): point the repo-based media store UNDER
  // src/ (NOT public/) so an uploaded image resolves through Astro's image() and
  // optimizes to AVIF+WebP instead of shipping raw. publicFolder is '' because the
  // media is not served from public/. Tina writes an absolute-style frontmatter
  // path here; a prebuild rewrite (Task 2) bridges it to the relative form image()
  // resolves — the exact string is OBSERVED before the regex is written (A1).
  media: {
    tina: {
      mediaRoot: 'src/assets/uploads',
      publicFolder: '',
    },
  },
  schema: {
    collections: [
      {
        // TAX-03 (Phase 3 stretch): make the taxonomy CMS-EDITABLE. This is a
        // JSON data collection over src/data/taxonomy.json — the SAME file
        // src/data/taxonomy.ts re-derives { taxonomy }, isValidSubcategory,
        // categoryHasSubcategories from (D-02 single source, no duplication).
        // Adding a subcategory item here edits that JSON; both the build-time
        // validator and the SubcategorySelect dropdown pick it up unchanged.
        //
        // Delete-guard note: local Tina has no server-side pre-delete
        // referential hook, so deleting a still-referenced subcategory cannot
        // be BLOCKED in the admin UI. The achievable safety net is BUILD-TIME
        // orphan detection — removing a referenced id makes a product fail
        // superRefine and the build goes RED (empirically verified, TAX-03).
        name: 'taxonomy',
        label: 'Taxonomy (Categories & Subcategories)',
        path: 'src/data',
        format: 'json',
        // Single JSON file, not a folder of many — match only taxonomy.json.
        match: {
          include: 'taxonomy',
        },
        // Editing structure only; no create/delete of the file itself.
        ui: {
          allowedActions: {
            create: false,
            delete: false,
          },
        },
        fields: [
          {
            type: 'object',
            name: 'categories',
            label: 'Categories',
            list: true,
            ui: {
              // Show the category label in the collapsed list row.
              itemProps: (item) => ({ label: item?.label ?? item?.id }),
            },
            fields: [
              {
                type: 'string',
                name: 'id',
                label: 'Category ID (stable, kebab-case)',
                required: true,
              },
              {
                type: 'string',
                name: 'label',
                label: 'Category Label (display)',
                required: true,
              },
              {
                type: 'object',
                name: 'subcategories',
                label: 'Subcategories',
                list: true,
                ui: {
                  itemProps: (item) => ({ label: item?.label ?? item?.id }),
                },
                fields: [
                  {
                    type: 'string',
                    name: 'id',
                    label: 'Subcategory ID (stable, kebab-case)',
                    required: true,
                  },
                  {
                    type: 'string',
                    name: 'label',
                    label: 'Subcategory Label (display)',
                    required: true,
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: 'product',
        label: 'Products',
        path: 'src/content/product',
        format: 'md',
        ui: {
          // Auto-slug (SLUG-01, D-06): the editor never types a filename. Tina
          // derives it from `caption` on create; readonly hides/locks the field.
          // Slugify fires only on create, which is exactly Target 3's test.
          filename: {
            readonly: true,
            slugify: (values) =>
              (values?.caption ?? 'untitled')
                .toString()
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9]+/g, '-') // URL-safe; Tina allows a-z0-9-_./
                .replace(/^-+|-+$/g, ''), // strip leading/trailing dashes
          },
        },
        fields: [
          {
            type: 'string',
            name: 'caption',
            label: 'Caption',
            required: true,
          },
          {
            type: 'string',
            name: 'category',
            label: 'Category',
            required: true,
            // Options sourced from the single-source taxonomy (D-02); value is
            // the stable id (D-03), never the display label.
            options: categoryOptions,
          },
          {
            // Dependent (category-driven) custom field (Plan 03, D-01). Stays a
            // Tina `string` field (frontmatter stores the stable id) but renders
            // through SubcategorySelect, whose <option>s are filtered to the chosen
            // category's subcategories from the single-source taxonomy (D-02/D-03).
            type: 'string',
            name: 'subcategory',
            label: 'Subcategory',
            ui: { component: SubcategorySelect },
          },
          {
            type: 'image',
            name: 'image',
            label: 'Image',
          },
          {
            type: 'boolean',
            name: 'featured',
            label: 'Featured',
          },
        ],
      },
    ],
  },
});
