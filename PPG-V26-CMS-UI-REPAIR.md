# People Pulse Global — CMS UI repair v26

## Scope

This release repairs shared CMS workspace components so the improvements apply across Page Builder, Site Content, Navigation, Recruitment, Settings, Media-related views and the Overview dashboard. No MySQL schema or website-content data migration is introduced.

## Issues found and fixed

1. **Viewport-width data panels.** `AdminDataContainer` used `w-100vw` while nested in a workspace grid. This allowed the 22 shared panel usages to size against the browser viewport rather than their parent column and could create horizontal overflow. It now uses `w-full min-w-0 max-w-full`.
2. **Controls were forced to 40px.** A broad global rule applied `min-height:40px` to every button and every input, including icon buttons, checkboxes and radio controls. The rule now targets text-entry fields/selects only; compact controls retain their component dimensions.
3. **Sidebar foreground token was invalid.** The sidebar used `text-text`, which is not a CMS semantic token. It now uses `bg-sidebar text-sidebar-foreground` and explicit active/hover states from the light/dark sidebar palette.
4. **Content cards had no default border.** The shared Card primitive used `border-0`, making cards blend into surrounding panels. It now has a visible theme-aware border and shrink-safe width by default.
5. **Toolbars lacked a complete panel boundary.** The shared toolbar used a bottom-only border and sat at the same z-index as global header layers. It now uses a full card boundary, restrained shadow and a lower sticky stacking level.
6. **Workspace consistency and small-screen layouts.** Added CMS-scoped layout rules for the viewport grid, data panels, tables, editor tabs, headings, text fields, mobile panel sizing and table overflow. Public site components are not affected by these rules.
7. **Data-panel height.** The default panel height was reduced from 84dvh to 78dvh to leave space for the global header and fixed status/footer rows on shorter screens; mobile panels become content-height with their own table scroll areas.

## Files changed

- `packages/cms-kit-core/src/admin/cms/AdminDataContainer.tsx`
- `packages/cms-kit-core/src/admin/cms/AdminAppShell.tsx`
- `packages/cms-kit-core/src/admin/cms/AdminToolbar.tsx`
- `packages/cms-kit-core/src/ui/card.tsx`
- `src/app/globals.css`
- `scripts/audit-ppg-v26-admin-ux.mjs`
- `package.json`
- `README.md`

## Verification

`npm run cms:audit` completed successfully. The individual audit results are:

| Audit | Result |
|---|---:|
| CMS route coverage | 48/48 |
| Page Builder synchronization | 24/24 |
| Media/UI | Passed |
| Template implementation | 33/33 |
| Public layout stability | 23/23 |
| UI/CMS synchronization | 17/17 |
| v25 integration completion | 25/25 |
| v26 CMS UX regression checks | 11/11 |
| **Counted regression assertions** | **194/194** |

Additional checks:
- TypeScript/TSX syntax transpilation: 246 files, 0 syntax errors.
- CSS parser: `src/app/globals.css` 4,085 rules, no parse errors; `packages/cms-kit-core/styles.css` 605 rules, no parse errors.
- All `scripts/*.mjs` pass `node --check`.
- ZIP archive integrity checked with `unzip -t`.

## Not verified in this environment

`npm ci --ignore-scripts --no-audit --no-fund` timed out. A dependency-backed semantic typecheck, CMS package build, Next.js production build, interactive browser rendering and live MySQL writes could not be run here. The static audits and source syntax checks do not prove runtime rendering. Verify these items locally after installing dependencies.

## Local validation

From the extracted `ppg-ui-repair` project root, with the existing `.env.local` and MySQL `DATABASE_URL`:

```bash
npm ci
npm run cms:audit
npm run typecheck
npm run db:seed
npm run dev
```

This UI-only repair does not require new MySQL migrations and does not modify saved website content.
