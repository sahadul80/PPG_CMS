# People Pulse Global — v25 UI repair and verification report

## Scope

This update addresses the reported missing mobile navigation drawer, enlarges and improves the Contact section, and fixes theme-specific colour handling for CMS-designed sections. It is based on the v24 PPG project and preserves the existing MySQL/CMS architecture and content model.

## Changes

### Mobile navigation drawer
- The mobile navigation is rendered through a portal attached to `document.body`, outside the sticky header's stacking and containing contexts.
- The drawer and backdrop use explicit fixed positioning and a high stacking order; the drawer occupies the dynamic viewport and respects device safe-area insets.
- The mobile menu trigger is explicitly shown at the same 1200px breakpoint used by the component's media query.
- The drawer header and Contact action remain fixed within the drawer while the links region scrolls independently.
- The implementation retains Escape handling, focus trapping/restoration, and background scroll locking.
- Media-query change handling includes the legacy Safari `addListener`/`removeListener` fallback.

### Contact section
- Increased section breathing room and content width.
- Increased heading scale, body copy size, contact-card dimensions, form-panel padding and form-control tap targets.
- Improved field borders, labels, placeholder contrast and focus visibility.
- The form stacks into a single column on narrow viewports; the information and form panels stack before either becomes cramped.
- Light and dark themes retain readable contrast. The form panel uses a light surface with dark form text in both themes to keep inputs legible.

### CMS section colours
- Theme-specific section background and text variables are now applied only when the relevant theme value is configured.
- A missing dark value falls back to a configured light value; a missing value for both themes leaves the original template styling intact.
- Nested headings, body copy, lists, table cells, metadata and links inherit the configured text override without forcing unconfigured sections to transparent/inherit colours.
- `sectionDesignStyle` no longer emits inline foreground/background colours that would override template theme styles when the opposite theme value is absent.

## Verification

### Static project audits

`npm run cms:audit` completed successfully:

| Audit | Result |
|---|---:|
| CMS route coverage | 48/48 |
| Page Builder synchronization | 24/24 |
| Media/UI | 13/13 |
| Template implementation | 33/33 |
| Public layout stability | 23/23 |
| UI/CMS synchronization | 17/17 |
| v25 completion / integration | 25/25 |
| **Total** | **183/183** |

Additional syntax checks:
- TypeScript/TSX syntax transpilation: 250 files, 0 syntax diagnostics.
- CSS parsing: 3,184 top-level rules, 0 parse errors.
- Updated audit scripts pass `node --check`.
- ZIP archive integrity checked with `unzip -t`.

## Limitations / checks still required in the deployment environment

- `npm ci --ignore-scripts --no-audit --no-fund` timed out in this environment. Partial `node_modules` was removed from the deliverable.
- A dependency-backed semantic TypeScript check and Next.js production build could not be completed here.
- A real mobile browser/physical-device test could not be completed here. The implementation is statically audited, but should be confirmed at mobile widths in the actual browser.
- No live MySQL database migration or write was performed. The UI repair does not change the database schema or require a new database configuration.

## Local verification

Run these commands from the extracted `ppg-ui-repair` project root, using the existing PPG `.env.local` and MySQL `DATABASE_URL`:

```bash
npm run ppg:verify-root
npm ci
npm run cms:audit
npm run typecheck
npm run db:seed
npm run dev
```

The package identity should be `ppg-frontend@0.1.0`. Do not run the commands from a different project directory.
