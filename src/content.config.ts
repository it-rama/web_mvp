// src/content.config.ts
// MUST live at the src/ root (NOT src/content/config.ts — the pre-v5 path
// silently unregisters the collection).
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
// The taxonomy is the single source both the (future) dropdown and this
// build-time validator consult. superRefine below reads these helpers so a
// category->subcategory mismatch fails the build, not just one page render.
import { categoryHasSubcategories, isValidSubcategory } from './data/taxonomy';

const product = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/product' }),
  // Schema-as-function form: required for the image() helper.
  schema: ({ image }) =>
    z
      .object({
        // NOTE: no `slug` field — routing uses the entry id (the filename).
        // NOTE: no `body` field — the markdown body is handled by render().
        caption: z.string().min(1),
        category: z.enum(['gloves', 'welding-apparel', 'workwear']), // stable ids, not display labels
        subcategory: z.string().optional(), // stores the stable id, never the display label
        image: image(), // required by omission of .optional()
        featured: z.boolean().default(false),
      })
      // One superRefine enforcing the three dependent-subcategory rules. The
      // PASS directions must build green here; the FAIL directions are asserted
      // at build in Plan 03 (SCAF-05).
      .superRefine((data, ctx) => {
        const hasSubs = categoryHasSubcategories(data.category);
        // (a) conditional-required: category with subs must supply one.
        if (hasSubs && !data.subcategory) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['subcategory'],
            message: `subcategory is required for category "${data.category}"`,
          });
        }
        // (b) edge case: category with no subs must NOT supply one.
        if (!hasSubs && data.subcategory) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['subcategory'],
            message: `category "${data.category}" has no subcategories; remove subcategory`,
          });
        }
        // (c) stable-id validity: a supplied subcategory must be a valid id for
        // its category (rejects a stored label or a cross-category id).
        if (data.subcategory && !isValidSubcategory(data.category, data.subcategory)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['subcategory'],
            message: `"${data.subcategory}" is not a valid subcategory id for "${data.category}"`,
          });
        }
      }),
});

export const collections = { product };
