# People Pulse Global — UI, Page Builder and MySQL implementation

This source combines the prior PPG homepage restoration and MySQL media implementation with the latest landing-page / Page Builder synchronization repair.

## Landing and Page Builder synchronization

- The 19 selectable PPG landing compositions are mapped to real public renderers and registered Page Builder section types.
- All 15 Page Builder schema section types retain a public renderer. Only the 13 supported types are offered for newly added generic sections. `diagram` and `donation` remain readable as legacy content only; new pages cannot add them as pretend fully designed components.
- Added a dedicated `npm run cms:audit-sync` audit and included it in `npm run cms:audit`. It checks selectable options, type registration, public renderer presence, editor/public data-source parity, explicit empty selections, collection defaults, News / Case Study item limits, hero slide rendering, duplicate alias prevention, migration safety and required CSS selectors.
- Fixed homepage fields that were edited in Page Builder but dropped by the bespoke public renderer, including button settings, manual/collection source modes, section visibility and collection-selection behavior.
- The hero now renders all configured slides, not just its first two.
- `Locations` uses the records in Website Essentials. `Mission, Vision & Values` uses Portfolio mission, vision and values or explicitly authored manual cards, and is no longer merged into `Why Choose Us`.
- Existing custom section content and manually-authored cards remain available. Empty selections stay empty; they do not silently fall back to every published record.
- Duplicate aliases that map to the same public section/anchor cannot be added more than once.
- Added stylesheet coverage for extra hero slides and honest legacy CTA messaging in light and dark themes.

## Previous PPG and MySQL work retained

- Restored the Archive(8) image-led PPG homepage and responsive internal page layouts as editable Page Builder sections.
- News and Case Studies use published MySQL records; no invented placeholder content is shown.
- Site Content exposes only PPG content types and uses the active site ID.
- MySQL stores new public media and private applicant files in `media_blobs` as `LONGBLOB`; no AWS/S3 credentials are required.
- The Drizzle `LONGBLOB` column uses a custom MySQL type compatible with the installed Drizzle version.
- The core active-site resolver is present under `packages/cms-kit-core/src/server/activeSite.ts`.
- Homepage seed version 10 retains edits and safely distinguishes Portfolio Mission/Vision/Values from Reasons.

## Apply the incremental patch

The incremental patch is based on `People-Pulse-Global-Updated-Source-Fixed.zip` from the preceding update. Extract it over the existing project root, preserving its folder paths. Keep `.env.local` and your existing MySQL database; back up the source and database first.

```bash
npm run cms:audit
npm run typecheck
npm run build
```

The seed uses the versioned migration and is designed to preserve administrator-authored page content. Do not point the command at a database you do not intend to update.

## Validation in this packaging environment

- Route / CMS / MySQL audit: **45/45 passed**.
- Public PPG UI and media audit: **passed**.
- Page Builder / public UI synchronization audit: **20/20 passed**.
- TypeScript / TSX syntax transpilation: **37 changed TypeScript source files passed**.
- Node syntax checks: **all three audit scripts passed**.
- Full workspace TypeScript typecheck and Next.js production build: **not verified in this packaging environment**, because project dependencies are not installed here. Run `npm run typecheck` and `npm run build` in the project after applying the patch.
