# PPG supplied-template UI recovery (v17)

## What was wrong in the previous deliveries

The previous archives did not reliably put the public homepage on the supplied People Pulse template. They retained the older Archive-style homepage composition and a seed-version guard that could leave the previous homepage document in MySQL unchanged after an upgrade. As a result, updating the frontend archive alone did not guarantee that the new UI would appear on an existing installation.

A second issue affected service detail pages: a legacy `contentFeed` section could prevent the template's grouped child-service catalogue from being loaded, so some inner service pages showed only their generic CMS feed.

## What v17 changes

- The canonical MySQL homepage document is migrated to version 17; this one-time upgrade republishes a legacy draft homepage and enables the hero, services, working-principles, mission/vision/values and contact sections. If a later seed has deleted a required core section, or all core sections have been hidden together, it repairs that failure without resetting isolated visibility choices.
- The homepage's template-first order is hero → service explorer → working principles → mission/vision/values → facts, then the retained visa, business, community, editorial and contact sections.
- The merge is keyed by `sectionId` / `homeComponent`, fills missing template fields, preserves existing saved values and visibility, and keeps administrator-added custom sections.
- The main template UI is mapped to CMS data: hero copy and slides from Page Builder; service tabs, categories, offerings and features from MySQL Site Content; reasons from the Company Strengths collection; mission/vision/values from Portfolio settings or manually authored Page Builder cards; and enquiries from the existing contact form.
- Recruitment, temporary staffing, commercial cleaning, visa support and community/business support service offerings are seeded as editable child `service` records in MySQL. Category names/descriptions and feature lists are ordinary Site Content fields.
- Parent service detail routes always resolve their published child offerings and display the grouped template detail component. A legacy service feed no longer suppresses that UI.
- The public shell keeps the CMS-fed header/navigation, footer, theme control, floating contact actions and startup guide. Admin routes and CMS APIs remain in place.
- A missing/unpublished/empty homepage shows an explicit CMS recovery surface with a link to `/admin`; it does not substitute a hard-coded public homepage.

## Upgrade an existing installation

After replacing the source archive, copy or verify `.env.local` and its MySQL `DATABASE_URL`, then run:

```bash
npm ci
npm run db:seed
npm run dev
```

`npm run dev` also applies `db:seed:run` before starting Next.js. The seed runs the MySQL migrations, repairs/updates the managed homepage document to v17, registers Site Content schemas, seeds missing service offerings, and preserves existing edited data. Do not run the public site against a database that has not been migrated.

For production, run `npm ci`, `npm run cms:migrate`, `npm run build`, then `npm run start` with the production MySQL connection and required environment variables configured.

## Main implementation files

- `src/app/page.tsx` — database-backed homepage route and unpublished-state UI.
- `src/app/components/ppg-page-shell.tsx` — shared public header, page body, footer and floating contact controls.
- `src/app/components/ppg-site-header.tsx` and `ppg-site-header-client.tsx` — CMS navigation and responsive interaction.
- `src/app/components/ppg-homepage.tsx` — supplied-template homepage layouts mapped to Page Builder and Site Content.
- `src/app/components/ppg-cms-page.tsx` and `ppg-cms-section-view.tsx` — CMS inner pages and generic section renderer.
- `src/app/components/template/` — reusable UI, feature sections, service explorer/detail, newsletter and typed browser event contracts.
- `src/app/globals.css` — scoped template visual system and responsive/dark styles.
- `src/app/lib/ppg-company-content.ts` and `src/app/lib/ppg-site-content.ts` — PPG-owned data catalogue and MySQL reads.
- `scripts/migrate-cms.ts` and `scripts/ppg-page-seed.ts` — MySQL schema/content seed and v17 homepage upgrade.

## Checks

The final source audit passes 48/48 CMS route checks, 24/24 Page Builder synchronization checks, 13/13 media/UI checks and 21/21 template implementation checks. The source parser checked 418 TypeScript/TSX files with zero syntax errors and 471 relative imports with zero unresolved paths. The global stylesheet parsed with zero CSS syntax errors. The CMS UI coverage audit also passes.

A dependency-backed semantic typecheck and production Next.js build were not completed in this environment because dependencies are not installed here. The package lockfile is included; run the commands above in the project environment and verify against your MySQL instance before deployment.


## v18 landing visibility repair

The previous reveal wrapper initialized long public sections at `opacity: 0` and waited for a 16% viewport-ratio intersection. Full service catalogues can be taller than the viewport, so the required ratio could never be reached and their content stayed invisible. The v18 implementation makes all content visible in server-rendered markup; IntersectionObserver now adds motion only, with threshold zero. The large service panels and template feature/mission cards no longer start at opacity zero.

The v18 seed also upgrades a v17 homepage that had only the hero enabled. It restores visibility for all managed landing sections once, keeps saved text/images/links and custom Page Builder sections, and leaves future individual visibility edits under administrator control. Run `npm run db:seed` once after extracting v19.
