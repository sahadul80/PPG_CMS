# People Pulse Global — v29 How We Work Contrast Fix

## Changes

- Corrected the homepage “How we work” / operations section for the actual pale background used by the current template.
- Replaced translucent process cards with opaque white cards and dark, readable labels and descriptions.
- Increased the size of small process labels and supporting text.
- Improved carousel control, focus-ring, border and pagination visibility.
- Added a coordinated dark-theme palette for the section, cards, headings, supporting copy and controls.
- Kept the existing CMS-driven process content, carousel interactions, responsive card sizing and database structure unchanged.

## Contrast checks

The updated key text pairs were checked against WCAG relative-luminance contrast calculations:

| Pair | Contrast |
|---|---:|
| Light-theme card body (`#4d606b` on `#ffffff`) | 6.56:1 |
| Light-theme category (`#465f6c` on `#ffffff`) | 6.74:1 |
| Light-theme kicker (`#435e6c` on `#edf3f4`) | 6.13:1 |
| Light-theme heading (`#263743` on `#edf3f4`) | 10.95:1 |
| Dark-theme card body (`#c4d1d7` on `#203944`) | 7.77:1 |
| Dark-theme heading (`#eef5f7` on `#142832`) | 13.80:1 |

## Validation

- `node scripts/audit-ppg-v28-screenshot-fixes.mjs` — 15/15 checks passed.
- `node scripts/audit-cms-route-coverage.mjs` — 48/48 checks passed.
- `node scripts/audit-ppg-page-builder-sync.mjs` — 24/24 checks passed.
- `node scripts/audit-ppg-media-ui.mjs` — passed.
- `node scripts/audit-template-implementation.mjs` — 33/33 checks passed.
- `node scripts/audit-public-layout-stability.mjs` — 23/23 checks passed.

No database migration is required. A full production build and live browser verification were not performed in this environment.
