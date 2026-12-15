# PPG Page Builder TypeScript Build Fix

## Changes

- Fixed the section-type switcher so existing bilingual body content is converted to the destination section schema. `richText` receives `Bilingual[]`; body-bearing generic sections receive a `Bilingual` value. Invalid JSON shapes are not assigned to typed fields.
- Added `hasAuthoredSectionItems`, `isLegacyManualLandingCardsSection`, and `isManualStatsLandingSection` helpers. These avoid unsafe direct access to `items` on the `PageSection` discriminated union and keep legacy manual-content detection consistent.
- Recomputed the manual statistics condition inside `SectionCollectionEditor`; it no longer references `manualStatsSection` from the separate `SectionCard` component scope.
- Extended the Page Builder synchronization audit to guard body normalization and shared manual-content detection.

## Validation performed

- CMS route/data audit: 45/45 passed.
- PPG UI/MySQL media audit: passed.
- Page Builder synchronization audit: 22/22 passed.
- TypeScript TSX transpilation/syntax check for `PageBuilderPage.tsx`: passed.

A full semantic TypeScript build and Next.js production build were not completed in this environment because `npm ci` did not finish and required type packages were unavailable. Run the commands below on the development machine to confirm the full build.

## Apply

Extract `PPG-PageBuilder-TypeScript-Build-Fix.zip` into the project root, or use the complete updated source archive.

```bash
npm run cms:audit
npm run typecheck
npm run build
```
