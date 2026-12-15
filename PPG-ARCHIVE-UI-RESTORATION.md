# People Pulse Global — Archive UI comparison and restoration

Compared the latest `People-Pulse-Global-PageBuilder-Build-Fixed.zip` source with the uploaded `Archive.zip` (the uploaded `Archive.zip` is byte-identical to `Archive(8).zip`).

## Inventory results

- Original `src/app/components`: 50 files; current: 50; missing: 0.
- Original `src/app`: 142 files; current: 142; missing: 0.
- Original `public`: 87 files; current: 87; missing: 0.
- No original source file or public asset was missing from the latest source archive.
- The old archive contains generated workspace `dist` outputs not included in the latest source archive. These are build artifacts, not the original UI source. The latest project must regenerate them using `npm run cms:build`; stale outputs from the old archive should not be copied over because they predate the MySQL media migration.

## Confirmed UI/runtime regressions repaired

1. Community project cards no longer used the six visual fallback images from Archive(8) when an editor had not assigned an image. The public homepage now uses the CMS image when present, otherwise the same Archive(8) image sequence.
2. `npm run dev` built workspace packages but did not run the edit-preserving MySQL content/page seed before launching Next.js. The v10 homepage migration was therefore skipped by a normal development start. The command now runs `npm run db:seed:run` after `cms:build` and before `next dev`, so old homepage documents are upgraded before first render. The seed's versioned merge preserves authored page fields, section order and custom sections.

## Updated startup order

`npm run env:check && npm run cms:build && npm run db:seed:run && next dev --webpack --port 8000`

## Verification

- CMS route/data audit: 45/45.
- PPG UI / MySQL media audit: passed.
- Page Builder synchronization audit: 24/24.
- Full `npm run typecheck` / production Next build was not run in this packaging environment because its dependency installation did not complete. Run it locally after extracting the project.
