# People Pulse Global — Media Visibility & UI Refinement

## Scope

This update addresses the reported CMS-uploaded image visibility issue and the missing/inconsistent card styling, light-theme contrast, and responsive behavior. It is layered on the previously restored PPG project and keeps its MySQL media architecture.

## CMS media visibility

- New media IDs continue to use the same-origin `/api/cms/media/:id` endpoint.
- Compatibility URLs under `/api/media/:id` are retained.
- Legacy storage keys such as `media/2026/12/photo.jpg`, `/uploads/media/...`, and `uploads/media/...` are normalized to the MySQL-backed `by-key` endpoint instead of being emitted as invalid relative image paths.
- CMS fields accept both string URLs and object-shaped media values (`src`, `url`, `uri`, and localized `en` values).
- Public brand/header/footer logos and homepage image fields use the shared resolver.
- Admin media previews and Page Builder collection thumbnails load same-origin media URLs directly, avoiding an unnecessary image-optimizer hop for private/admin media previews.
- The older media route forms remain available through compatibility route handlers.

## UI refinement

- Added consistent PPG card surfaces, borders, radius, image crops, metadata, tags, link styles, hover/focus states, and empty/placeholder treatments.
- Added styling for previously unstyled homepage modules and legacy section blocks.
- Improved light-theme body, heading, link, badge, muted text, placeholder, and border contrast.
- Added coordinated dark-theme surfaces and text tokens.
- Refined Page Builder/public content styling for cards, galleries, lists, timelines, tables, reports, video, CTA, contact blocks, and collection feeds.
- Added tablet and mobile layouts at the existing responsive breakpoints, with overflow handling for grids, long text, controls, and media.
- Added reduced-motion handling for transitions and hover movement.

## Files changed or added

- `packages/cms-kit-core/src/mediaUrl.ts`
- `packages/cms-kit-core/src/admin/MediaField.tsx`
- `packages/cms-kit-page-builder/src/admin/PageBuilderPage.tsx`
- `src/app/components/ppg-site-header.tsx`
- `src/app/components/ppg-page-shell.tsx`
- `src/app/components/ppg-cms-footer.tsx`
- `src/app/components/ppg-homepage.tsx`
- `src/app/layout.tsx`
- `src/app/globals.css`
- `src/app/api/media/[id]/route.ts`
- `src/app/api/media/by-key/[...key]/route.ts`
- `scripts/audit-ppg-media-ui.mjs`
- `package.json`

## Validation performed

- `npm run cms:audit`: route/data audit 45/45; Page Builder sync audit 24/24; dedicated media/UI audit 13/13; existing PPG UI/MySQL media audit passed.
- Isolated TypeScript compilation of the media URL utility passed.
- Runtime resolver checks passed for current IDs, compatibility IDs, bare `media/...` keys, `/uploads/media/...` keys, and object-shaped `src` values. Unsafe `javascript:` values are rejected.
- Changed audit script passed `node --check`.
- CSS brace/parenthesis balance passed.
- A static scan found 254 literal PPG UI class names; all are styled, except `.ppg-inner-site`, which is a structural wrapper marker and intentionally needs no standalone visual rule.

## Build verification limitation

A complete semantic workspace typecheck and Next.js production build were **not run in this environment** because project dependencies (`node_modules`) are not installed here. Static audits and the isolated media utility checks are not a substitute for a full build.

Run these commands from the project root on the development machine:

```bash
npm ci
npm run cms:audit
npm run typecheck
npm run build
```

When `npm ci` has already completed successfully, it does not need to be repeated.

## Data safety

This patch changes application code, URL normalization, styles, and audit scripts. It does not run migrations or modify existing MySQL content records. Existing content and uploaded media remain in the database.
